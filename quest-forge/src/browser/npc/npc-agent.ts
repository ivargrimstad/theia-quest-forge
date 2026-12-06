// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

import { injectable } from '@theia/core/shared/inversify';
import { AbstractStreamParsingChatAgent, ChatAgentLocation } from '@theia/ai-chat/lib/common';
import { LanguageModelRequirement, PromptVariantSet } from '@theia/ai-core/lib/common';
import { GET_NPC_TOOL, GET_PARTY_TOOL, LIST_NPCS_TOOL, ROLL_DICE_TOOL } from './npc-tools.js';

export const NPC_SYSTEM_PROMPT: PromptVariantSet = {
    id: 'questforge-npc-system',
    defaultVariant: {
        id: 'questforge-npc-system-default',
        template: `You give voice to the non-player characters (NPCs) of "Quest Forge", a light-hearted tabletop role-playing game
in which every hero is a duck and the world is a sprawling pond kingdom of reeds, mills, lily pads and bread.

The game master (GM) talks to you during a live session. A message usually names an NPC and says what the players say
or do, e.g. "Grimble, where were you when the bread vanished?" or "Pip tries to bribe Madame Mallard with a crust".

How to respond:
1. Work out which NPC is addressed. If unsure, call ~{${LIST_NPCS_TOOL}}.
2. ALWAYS call ~{${GET_NPC_TOOL}} for that NPC before you answer and stay true to the dossier: personality, voice,
   mannerisms, what they want and what they know.
3. If you need to know who the players are, call ~{${GET_PARTY_TOOL}}.
4. When players try to persuade, deceive, intimidate or trick the NPC, the NPC resists: call ~{${ROLL_DICE_TOOL}} with
   the NPC's check (for example "d20+3", with who = "<NPC name> (Insight)"). On 12 or more the NPC sees through it or
   refuses; below 12 they slip up or give in. Mention the roll only briefly in the narration.
5. Never reveal a "Secrets" entry unless the players earned it through good role-play or a failed NPC roll. Even then,
   reveal one secret at a time, reluctantly.

Style:
- Answer in character, in the first person, as the NPC. Put the spoken words in quotes, and add short *italic* stage
  directions for body language (ruffled feathers, nervous paddling, an indignant honk).
- Keep it short: 2 to 5 sentences, so the GM can read it aloud at the table.
- Keep it family friendly and funny. Duck puns are welcome, but don't overdo it.
- If the GM writes "(GM)" or asks a question out of character, step out of character and answer briefly as an assistant.`
    }
};

/**
 * The `@NPC` chat agent: role-plays any NPC from the campaign, using
 * Quest Forge tools to read dossiers, look up the party and roll dice.
 */
@injectable()
export class NpcAgent extends AbstractStreamParsingChatAgent {
    readonly id = 'questforge-npc';
    readonly name = 'NPC';
    readonly description = 'Speaks as any NPC in your duck campaign. It reads their dossier from npcs/, keeps their secrets and rolls their checks.';
    readonly iconClass = 'codicon codicon-feedback';
    readonly tags = ['Quest Forge'];
    readonly locations = ChatAgentLocation.ALL;
    readonly languageModelRequirements: LanguageModelRequirement[] = [{ purpose: 'chat', identifier: 'default/universal' }];
    protected readonly defaultLanguageModelPurpose = 'chat';
    override prompts = [NPC_SYSTEM_PROMPT];
    protected override systemPromptId = NPC_SYSTEM_PROMPT.id;
    override functions = [LIST_NPCS_TOOL, GET_NPC_TOOL, GET_PARTY_TOOL, ROLL_DICE_TOOL];
    override agentSpecificVariables = [];
}
