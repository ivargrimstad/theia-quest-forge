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
import URI from '@theia/core/lib/common/uri';
import { Diagnostic, DiagnosticSeverity, Range } from '@theia/core/shared/vscode-languageserver-protocol';
import { ProblemManager } from '@theia/markers/lib/browser';
import { MonacoWorkspace } from '@theia/monaco/lib/browser/monaco-workspace';
import { FileService } from '@theia/filesystem/lib/browser/file-service';
import { findDice, isStandardDie } from '../../common/dice.js';
import { assessEncounter, FOES_LINE, findMentions, NPC_FOLDER, parseEncounters, parseFoes, QUEST_EXTENSION } from '../../common/quest-model.js';
import { CampaignService } from '../campaign-service.js';

export const QUEST_FORGE_MARKER_OWNER = 'quest-forge';

/**
 * Checks `.quest` files and reports to the Problems view: deadly or empty
 * encounters, unreadable foe lines, unknown NPCs and suspicious dice.
 * Re-runs while you type and whenever a duck's sheet changes.
 */
@injectable()
export class EncounterValidator implements FrontendApplicationContribution {

    @inject(ProblemManager) protected readonly problemManager: ProblemManager;
    @inject(MonacoWorkspace) protected readonly workspace: MonacoWorkspace;
    @inject(FileService) protected readonly fileService: FileService;
    @inject(CampaignService) protected readonly campaign: CampaignService;

    /** Last known content of each validated `.quest` file. */
    protected readonly contents = new Map<string, string>();

    onStart(): void {
        this.workspace.onDidOpenTextDocument(model => this.validateModel(model.uri, model.getText()));
        this.workspace.onDidChangeTextDocument(event => this.validateModel(event.model.uri, event.model.getText()));
        this.campaign.onDidChange(() => this.validateAll());
        // The campaign may have finished loading before we subscribed
        this.campaign.ready().then(() => this.validateAll());
        this.fileService.onDidFilesChange(event => {
            for (const change of event.changes) {
                if (change.resource.path.ext === QUEST_EXTENSION && !this.isOpen(change.resource)) {
                    this.validateFile(change.resource);
                }
            }
        });
    }

    protected isOpen(uri: URI): boolean {
        return this.workspace.textDocuments.some(doc => doc.uri === uri.toString());
    }

    protected validateModel(uri: string, text: string): void {
        if (uri.endsWith(QUEST_EXTENSION)) {
            this.validate(new URI(uri), text);
        }
    }

    protected async validateAll(): Promise<void> {
        const root = await this.campaign.root();
        if (!root) {
            return;
        }
        const files = await this.findQuestFiles(root, 2);
        await Promise.all(files.map(uri => this.validateFile(uri)));
    }

    protected async findQuestFiles(folder: URI, depth: number): Promise<URI[]> {
        try {
            const stat = await this.fileService.resolve(folder);
            const children = stat.children ?? [];
            const files = children.filter(c => c.isFile && c.name.endsWith(QUEST_EXTENSION)).map(c => c.resource);
            if (depth > 0) {
                for (const dir of children.filter(c => c.isDirectory && !c.name.startsWith('.') && c.name !== 'node_modules')) {
                    files.push(...await this.findQuestFiles(dir.resource, depth - 1));
                }
            }
            return files;
        } catch {
            return [];
        }
    }

    protected async validateFile(uri: URI): Promise<void> {
        const open = this.workspace.textDocuments.find(doc => doc.uri === uri.toString());
        if (open) {
            this.validate(uri, open.getText());
            return;
        }
        try {
            this.validate(uri, (await this.fileService.read(uri)).value);
        } catch {
            this.problemManager.setMarkers(uri, QUEST_FORGE_MARKER_OWNER, []);
        }
    }

    protected validate(uri: URI, text: string): void {
        this.problemManager.setMarkers(uri, QUEST_FORGE_MARKER_OWNER, this.computeDiagnostics(uri, text));
    }

    computeDiagnostics(uri: URI, text: string): Diagnostic[] {
        const diagnostics: Diagnostic[] = [];
        const lines = text.split(/\r?\n/);
        const lineRange = (line: number, start = 0, end = lines[line]?.length ?? 0) => Range.create(line, start, line, end);
        const diagnostic = (range: Range, severity: DiagnosticSeverity, message: string, code?: string): Diagnostic =>
            ({ range, severity, message, code, source: 'Quest Forge' });

        // Encounter balance
        const party = this.campaign.party.map(p => p.sheet);
        for (const encounter of parseEncounters(text)) {
            const range = lineRange(encounter.line);
            if (encounter.foes.length === 0) {
                diagnostics.push(diagnostic(range, DiagnosticSeverity.Warning,
                    `Encounter '${encounter.name}' has no foes. Add a line like "foes: 3x Rat Bandit (threat 1/4)".`, 'empty-encounter'));
                continue;
            }
            if (party.length === 0) {
                continue;
            }
            const a = assessEncounter(encounter, party);
            const numbers = `threat ${a.threat} vs. party power ${a.partyPower}`;
            if (a.difficulty === 'deadly') {
                diagnostics.push(diagnostic(range, DiagnosticSeverity.Error,
                    `Encounter '${encounter.name}' is DEADLY for the party (${numbers}). Expect lost feathers.`, 'deadly-encounter'));
            } else if (a.difficulty === 'hard') {
                diagnostics.push(diagnostic(range, DiagnosticSeverity.Warning,
                    `Encounter '${encounter.name}' is hard (${numbers}). Keep some bread crumbs handy.`, 'hard-encounter'));
            } else if (a.difficulty === 'trivial') {
                diagnostics.push(diagnostic(range, DiagnosticSeverity.Information,
                    `Encounter '${encounter.name}' is trivial (${numbers}). The ducks may get bored.`, 'trivial-encounter'));
            }
        }

        // Unreadable foe entries
        lines.forEach((line, index) => {
            const foes = FOES_LINE.exec(line);
            if (!foes) {
                return;
            }
            let offset = line.indexOf(foes[1]);
            for (const entry of foes[1].split(',')) {
                const trimmed = entry.trim();
                const start = offset + entry.indexOf(trimmed);
                if (trimmed && parseFoes(trimmed).length === 0) {
                    diagnostics.push(diagnostic(lineRange(index, start, start + trimmed.length), DiagnosticSeverity.Error,
                        `Can't read foe "${trimmed}". Expected something like "2x Snapping Turtle (threat 2)".`, 'bad-foe'));
                }
                offset += entry.length + 1;
            }
        });

        // Unknown NPCs (dossiers themselves may mention anyone)
        const isDossier = uri.path.dir.base === NPC_FOLDER;
        if (!isDossier && this.campaign.npcs.length > 0) {
            for (const mention of findMentions(text)) {
                if (!this.campaign.findNpc(mention.slug)) {
                    diagnostics.push(diagnostic(lineRange(mention.line, mention.start, mention.end), DiagnosticSeverity.Warning,
                        `Unknown NPC @${mention.slug}: there is no npcs/${mention.slug}.quest dossier.`, 'unknown-npc'));
                }
            }
        }

        // Odd dice
        lines.forEach((line, index) => {
            for (const dice of findDice(line)) {
                if (!isStandardDie(dice.expression)) {
                    diagnostics.push(diagnostic(lineRange(index, dice.start, dice.end), DiagnosticSeverity.Information,
                        `${dice.expression.text} uses a d${dice.expression.sides}, which is not a standard die.`, 'odd-die'));
                }
            }
        });

        return diagnostics;
    }
}
