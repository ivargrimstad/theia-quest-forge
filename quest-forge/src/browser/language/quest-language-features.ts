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
import { FrontendApplicationContribution } from '@theia/core/lib/browser';
import { Emitter } from '@theia/core/lib/common';
import * as monaco from '@theia/monaco-editor-core';
import { describeRoll, findDice, formatModifier, isStandardDie, roll, stats } from '../../common/dice.js';
import { assessEncounter, ENCOUNTER_HEADING, foeEmoji, MENTION_REGEX, parseEncounters } from '../../common/quest-model.js';
import { CampaignService } from '../campaign-service.js';
import { QuestForgeCommands } from '../quest-forge-commands.js';
import { QUEST_LANGUAGE_ID } from './quest-grammar-contribution.js';

const DIFFICULTY_ICON = { trivial: '🪶', fair: '⚖️', hard: '🔥', deadly: '☠️' } as const;

/**
 * Editor smarts for `.quest` files: hover a die to roll it, code lenses to
 * roll checks and start encounters, and `@` completion for NPCs.
 */
@injectable()
export class QuestLanguageFeatures implements FrontendApplicationContribution {

    @inject(CampaignService) protected readonly campaign: CampaignService;

    protected readonly onDidChangeCodeLensesEmitter = new Emitter<monaco.languages.CodeLensProvider>();

    onStart(): void {
        monaco.languages.registerHoverProvider(QUEST_LANGUAGE_ID, { provideHover: (model, position) => this.provideHover(model, position) });
        const codeLensProvider: monaco.languages.CodeLensProvider = {
            onDidChange: this.onDidChangeCodeLensesEmitter.event,
            provideCodeLenses: model => this.provideCodeLenses(model)
        };
        monaco.languages.registerCodeLensProvider(QUEST_LANGUAGE_ID, codeLensProvider);
        this.campaign.onDidChange(() => this.onDidChangeCodeLensesEmitter.fire(codeLensProvider));
        this.campaign.ready().then(() => this.onDidChangeCodeLensesEmitter.fire(codeLensProvider));
        monaco.languages.registerCompletionItemProvider(QUEST_LANGUAGE_ID, {
            triggerCharacters: ['@'],
            provideCompletionItems: (model, position) => this.provideCompletions(model, position)
        });
    }

    protected provideHover(model: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.Hover | undefined {
        const line = model.getLineContent(position.lineNumber);
        const column = position.column - 1;

        const dice = findDice(line).find(d => d.start <= column && column <= d.end);
        if (dice) {
            const { expression } = dice;
            const s = stats(expression);
            const result = roll(expression);
            const standard = isStandardDie(expression) ? '' : `\n\n⚠️ *A d${expression.sides}? Even the frogs find that odd.*`;
            const range = new monaco.Range(position.lineNumber, dice.start + 1, position.lineNumber, dice.end + 1);
            return {
                range,
                contents: [
                    { value: `**🎲 ${expression.text}**: you rolled **${result.total}**` },
                    { value: '`' + describeRoll(result) + '`' },
                    { value: expression.sides === 'Q'
                        ? 'The Quack Die: counts the *Quack!* faces (2 of 6).'
                        : `min ${s.min} · avg ${Math.round(s.average * 10) / 10} · max ${s.max}${standard}` }
                ]
            };
        }

        const mentionRegex = new RegExp(MENTION_REGEX.source, 'g');
        let m: RegExpExecArray | null;
        while ((m = mentionRegex.exec(line)) !== null) {
            if (m.index <= column && column <= m.index + m[0].length) {
                const npc = this.campaign.findNpc(m[1]);
                const range = new monaco.Range(position.lineNumber, m.index + 1, position.lineNumber, m.index + m[0].length + 1);
                if (!npc) {
                    return { range, contents: [{ value: `**@${m[1]}**: no dossier found in \`npcs/\`. A mysterious stranger!` }] };
                }
                return {
                    range,
                    contents: [
                        { value: `**🦆 ${npc.name}**` },
                        { value: npc.tagline ? `*${npc.tagline}*` : '' },
                        { value: `Ask them anything in the AI chat: \`@npc ${npc.name}, …\`` }
                    ]
                };
            }
        }

        if (ENCOUNTER_HEADING.test(line)) {
            const encounter = parseEncounters(model.getValue()).find(e => e.line === position.lineNumber - 1);
            if (encounter) {
                const party = this.campaign.party.map(p => p.sheet);
                const a = assessEncounter(encounter, party);
                const foes = encounter.foes.map(f => `- ${foeEmoji(f.name)} ${f.count}× ${f.name} (threat ${f.threatText})`).join('\n');
                return {
                    contents: [
                        { value: `**${DIFFICULTY_ICON[a.difficulty]} ${encounter.name}**: ${a.difficulty.toUpperCase()}` },
                        { value: `Threat **${a.threat}** vs. party power **${a.partyPower}** (${party.length} ducks)` },
                        { value: foes || '*No foes listed yet. Add a `foes:` line.*' }
                    ]
                };
            }
        }
        return undefined;
    }

    protected provideCodeLenses(model: monaco.editor.ITextModel): monaco.languages.CodeLensList {
        const lenses: monaco.languages.CodeLens[] = [];
        const party = this.campaign.party.map(p => p.sheet);

        for (const encounter of parseEncounters(model.getValue())) {
            const range = new monaco.Range(encounter.line + 1, 1, encounter.line + 1, 1);
            const a = assessEncounter(encounter, party);
            lenses.push({
                range,
                command: {
                    id: QuestForgeCommands.START_ENCOUNTER.id,
                    title: `⚔️ Start encounter (${DIFFICULTY_ICON[a.difficulty]} ${a.difficulty})`,
                    arguments: [encounter.name, encounter.foes]
                }
            });
        }

        const lineCount = model.getLineCount();
        for (let lineNumber = 1; lineNumber <= lineCount; lineNumber++) {
            const line = model.getLineContent(lineNumber);
            if (/^\s*foes:/i.test(line)) {
                continue;
            }
            for (const dice of findDice(line).slice(0, 4)) {
                const dc = /\bDC\s*(\d+)/.exec(line.slice(dice.end))?.[1];
                const label = this.checkLabel(line, dice.start);
                lenses.push({
                    range: new monaco.Range(lineNumber, dice.start + 1, lineNumber, dice.end + 1),
                    command: {
                        id: QuestForgeCommands.ROLL.id,
                        title: `🎲 Roll ${dice.expression.text}${dc ? ` vs DC ${dc}` : ''}`,
                        arguments: [dice.expression.text, label]
                    }
                });
            }
        }
        return { lenses, dispose: () => { } };
    }

    /** Uses the text before the dice as a label, e.g. "Perception check: d20+2". */
    protected checkLabel(line: string, end: number): string | undefined {
        const text = line.slice(0, end).replace(/^[\s>*-]+/, '').replace(/[:(]\s*$/, '').replace(/\*\*/g, '').trim();
        return text && text.length <= 40 ? text : undefined;
    }

    protected provideCompletions(model: monaco.editor.ITextModel, position: monaco.Position): monaco.languages.CompletionList {
        const linePrefix = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
        const mention = /@([a-z0-9-]*)$/.exec(linePrefix);
        if (mention) {
            const range = new monaco.Range(position.lineNumber, position.column - mention[0].length, position.lineNumber, position.column);
            return {
                suggestions: this.campaign.npcs.map(npc => ({
                    label: `@${npc.slug}`,
                    kind: monaco.languages.CompletionItemKind.User,
                    detail: npc.name,
                    documentation: npc.tagline,
                    insertText: `@${npc.slug}`,
                    range
                }))
            };
        }
        const word = model.getWordUntilPosition(position);
        const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
        const suggestions: monaco.languages.CompletionItem[] = [
            {
                label: 'encounter',
                kind: monaco.languages.CompletionItemKind.Snippet,
                detail: 'New encounter block',
                insertText: '## Encounter: ${1:Trouble at the Reeds}\nfoes: ${2:3}x ${3:Rat Bandit} (threat ${4:1/4})\n$0',
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                range
            },
            {
                label: 'check',
                kind: monaco.languages.CompletionItemKind.Snippet,
                detail: 'Ability check',
                insertText: '${1:Instinct} check: d20${2:+2} vs DC ${3:12}',
                insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
                range
            },
            ...this.campaign.party.map(({ sheet }) => ({
                label: sheet.name,
                kind: monaco.languages.CompletionItemKind.Constant,
                detail: `${sheet.portrait ?? '🦆'} Level ${sheet.level} ${sheet.calling} · init ${formatModifier(sheet.initiativeBonus)}`,
                insertText: sheet.name,
                range
            }))
        ];
        return { suggestions };
    }
}
