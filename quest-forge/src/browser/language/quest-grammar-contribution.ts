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
import { LanguageGrammarDefinitionContribution, TextmateRegistry } from '@theia/monaco/lib/browser/textmate';
import * as monaco from '@theia/monaco-editor-core';

export const QUEST_LANGUAGE_ID = 'quest';
export const QUEST_SCOPE = 'source.quest';

/** A TextMate grammar for `.quest` session notes and NPC dossiers. */
export const QUEST_GRAMMAR = {
    scopeName: QUEST_SCOPE,
    name: 'Quest',
    patterns: [
        { include: '#encounterHeading' },
        { include: '#heading' },
        { include: '#quote' },
        { include: '#foes' },
        { include: '#label' },
        { include: '#inline' }
    ],
    repository: {
        encounterHeading: {
            match: '^(#{1,6})\\s*(Encounter:)(.*)$',
            captures: {
                1: { name: 'punctuation.definition.heading.quest' },
                2: { name: 'keyword.control.encounter.quest' },
                3: { name: 'entity.name.section.encounter.quest' }
            }
        },
        heading: {
            match: '^(#{1,6})\\s+(.*)$',
            captures: {
                1: { name: 'punctuation.definition.heading.quest' },
                2: { name: 'markup.heading.quest' }
            }
        },
        quote: {
            match: '^>.*$',
            name: 'markup.quote.quest'
        },
        foes: {
            begin: '^\\s*(foes:)',
            beginCaptures: { 1: { name: 'keyword.other.foes.quest' } },
            end: '$',
            patterns: [
                { match: '\\b(\\d+)\\s*(x)\\b', captures: { 1: { name: 'constant.numeric.count.quest' }, 2: { name: 'keyword.operator.quest' } } },
                { match: '\\((threat)\\s+([\\d/.]+)\\)', captures: { 1: { name: 'keyword.other.threat.quest' }, 2: { name: 'constant.numeric.threat.quest' } } },
                { match: '[A-Za-z][A-Za-z \' -]*?(?=\\s*\\()', name: 'entity.name.type.foe.quest' }
            ]
        },
        label: {
            match: '^\\s*(Read aloud|GM note|Secret|Loot|Hook|Personality|Wants|Voice|Secrets?|Mannerisms|Location|Role|Party|Treasure|Knows|Looks|Tactics):',
            captures: { 1: { name: 'keyword.other.label.quest' } }
        },
        inline: {
            patterns: [
                { match: '\\b\\d{0,2}d(?:\\d{1,3}|%|Q)(?:\\s*[+-]\\s*\\d{1,3})?\\b', name: 'constant.numeric.dice.quest' },
                { match: '\\bDC\\s*\\d+\\b', name: 'keyword.other.dc.quest' },
                { match: '@[a-z][a-z0-9-]*', name: 'variable.other.npc.quest' },
                { match: '\\*\\*[^*]+\\*\\*', name: 'markup.bold.quest' },
                { match: '(?<![*\\w])\\*[^*]+\\*(?![*\\w])', name: 'markup.italic.quest' },
                { match: '"[^"]*"', name: 'string.quoted.double.quest' },
                { match: '^\\s*[-*]\\s', name: 'punctuation.definition.list.quest' }
            ]
        }
    }
};

@injectable()
export class QuestGrammarContribution implements LanguageGrammarDefinitionContribution {

    registerTextmateLanguage(registry: TextmateRegistry): void {
        monaco.languages.register({
            id: QUEST_LANGUAGE_ID,
            extensions: ['.quest'],
            aliases: ['Quest', 'quest'],
            mimetypes: ['text/x-quest']
        });
        monaco.languages.setLanguageConfiguration(QUEST_LANGUAGE_ID, {
            wordPattern: /(@?[a-zA-Z0-9][\w-]*)/,
            brackets: [['(', ')'], ['[', ']']],
            autoClosingPairs: [
                { open: '(', close: ')' },
                { open: '[', close: ']' },
                { open: '"', close: '"' },
                { open: '**', close: '**' }
            ],
            surroundingPairs: [
                { open: '(', close: ')' },
                { open: '"', close: '"' },
                { open: '*', close: '*' }
            ]
        });
        registry.registerTextmateGrammarScope(QUEST_SCOPE, {
            async getGrammarDefinition() {
                return { format: 'json', content: QUEST_GRAMMAR };
            }
        });
        registry.mapLanguageIdToTextmateGrammar(QUEST_LANGUAGE_ID, QUEST_SCOPE);
    }
}
