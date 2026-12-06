// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

import { inject, injectable } from '@theia/core/shared/inversify';
import { ToolProvider, ToolRequest } from '@theia/ai-core/lib/common';
import { formatModifier, modifierFor } from '../../common/dice.js';
import { ABILITIES, ABILITY_INFO } from '../../common/quest-model.js';
import { CampaignService } from '../campaign-service.js';
import { DiceLog } from '../dice/dice-log.js';

export const LIST_NPCS_TOOL = 'questforge_listNpcs';
export const GET_NPC_TOOL = 'questforge_getNpcDossier';
export const GET_PARTY_TOOL = 'questforge_getParty';
export const ROLL_DICE_TOOL = 'questforge_rollDice';

const PROVIDER = 'quest-forge';

/** The tools are read-only (or roll dice), so they never need confirmation on stage. */
const alwaysAllow = () => ({ action: 'allow' as const });

/**
 * Tool results are always returned as JSON text. Theia's Anthropic provider sends an
 * array result as one text block per element and requires each element to be a
 * string, so returning an array of objects makes the API reject the whole request.
 */
function json(value: unknown): string {
    return JSON.stringify(value, undefined, 2);
}

function parseArgs(args: string): Record<string, string> {
    try {
        return args ? JSON.parse(args) : {};
    } catch {
        return {};
    }
}

@injectable()
export class ListNpcsTool implements ToolProvider {
    @inject(CampaignService) protected readonly campaign: CampaignService;

    getTool(): ToolRequest {
        return {
            id: LIST_NPCS_TOOL,
            name: LIST_NPCS_TOOL,
            providerName: PROVIDER,
            description: 'Lists every NPC in the campaign with their slug, name and one-line tagline.',
            parameters: { type: 'object', properties: {} },
            checkAutoAction: alwaysAllow,
            handler: async () => {
                await this.campaign.ready();
                return json(this.campaign.npcs.map(({ slug, name, tagline }) => ({ slug, name, tagline })));
            }
        };
    }
}

@injectable()
export class GetNpcDossierTool implements ToolProvider {
    @inject(CampaignService) protected readonly campaign: CampaignService;

    getTool(): ToolRequest {
        return {
            id: GET_NPC_TOOL,
            name: GET_NPC_TOOL,
            providerName: PROVIDER,
            description: 'Returns the full dossier of one NPC: personality, voice, what they want, what they know and their secrets.',
            parameters: {
                type: 'object',
                properties: { npc: { type: 'string', description: 'The NPC slug (e.g. "madame-mallard") or name' } },
                required: ['npc']
            },
            checkAutoAction: alwaysAllow,
            getArgumentsShortLabel: args => ({ label: parseArgs(args).npc ?? '', hasMore: false }),
            handler: async args => {
                await this.campaign.ready();
                const npc = this.campaign.findNpc(parseArgs(args).npc ?? '');
                return npc
                    ? npc.content
                    : `No NPC named "${parseArgs(args).npc}". Known NPCs: ${this.campaign.npcs.map(n => n.slug).join(', ')}`;
            }
        };
    }
}

@injectable()
export class GetPartyTool implements ToolProvider {
    @inject(CampaignService) protected readonly campaign: CampaignService;

    getTool(): ToolRequest {
        return {
            id: GET_PARTY_TOOL,
            name: GET_PARTY_TOOL,
            providerName: PROVIDER,
            description: 'Returns the player characters (the party of ducks): names, callings, levels, HP, ability modifiers and traits.',
            parameters: { type: 'object', properties: {} },
            checkAutoAction: alwaysAllow,
            handler: async () => {
                await this.campaign.ready();
                return json(this.campaign.party.map(({ sheet }) => ({
                    name: sheet.name,
                    species: sheet.species,
                    calling: sheet.calling,
                    level: sheet.level,
                    hp: `${sheet.hp}/${sheet.maxHp}`,
                    abilities: Object.fromEntries(ABILITIES.map(a => [ABILITY_INFO[a].label, formatModifier(modifierFor(sheet.abilities[a]))])),
                    traits: sheet.traits
                })));
            }
        };
    }
}

@injectable()
export class RollDiceTool implements ToolProvider {
    @inject(DiceLog) protected readonly diceLog: DiceLog;

    getTool(): ToolRequest {
        return {
            id: ROLL_DICE_TOOL,
            name: ROLL_DICE_TOOL,
            providerName: PROVIDER,
            description: 'Rolls dice in standard notation (e.g. "d20+3", "2d6") for an NPC check. The roll is shown to the table in the Dice Log.',
            parameters: {
                type: 'object',
                properties: {
                    notation: { type: 'string', description: 'Dice notation, e.g. "d20+2"' },
                    who: { type: 'string', description: 'Who rolls and for what, e.g. "Grimble (Deception)"' }
                },
                required: ['notation']
            },
            checkAutoAction: alwaysAllow,
            getArgumentsShortLabel: args => {
                const { notation, who } = parseArgs(args);
                return { label: who ? `${who}: ${notation}` : notation ?? '', hasMore: false };
            },
            handler: async args => {
                const { notation, who } = parseArgs(args);
                const result = this.diceLog.roll(notation ?? '', who);
                return result
                    ? json({ total: result.total, rolls: result.rolls, critical: result.critical, fumble: result.fumble })
                    : `"${notation}" is not valid dice notation.`;
            }
        };
    }
}
