// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { Emitter, Event } from '@theia/core/lib/common';
import URI from '@theia/core/lib/common/uri';
import { FileService } from '@theia/filesystem/lib/browser/file-service';
import { WorkspaceService } from '@theia/workspace/lib/browser';
import { DUCK_SHEET_SUFFIX, DuckSheet, NPC_FOLDER, PARTY_FOLDER, QUEST_EXTENSION, slugToName } from '../common/quest-model.js';

export interface PartyMember {
    uri: URI;
    sheet: DuckSheet;
}

export interface NpcDossier {
    slug: string;
    uri: URI;
    name: string;
    tagline: string;
    content: string;
}

/**
 * Knows the campaign that is open in the workspace: the party of ducks
 * (`party/*.duck.json`) and the NPC dossiers (`npcs/*.quest`).
 */
@injectable()
export class CampaignService {

    @inject(FileService) protected readonly fileService: FileService;
    @inject(WorkspaceService) protected readonly workspaceService: WorkspaceService;

    protected readonly onDidChangeEmitter = new Emitter<void>();
    readonly onDidChange: Event<void> = this.onDidChangeEmitter.event;

    protected _party: PartyMember[] = [];
    protected _npcs: NpcDossier[] = [];
    protected loading: Promise<void> | undefined;

    get party(): PartyMember[] { return this._party; }
    get npcs(): NpcDossier[] { return this._npcs; }

    @postConstruct()
    protected init(): void {
        this.workspaceService.onWorkspaceChanged(() => this.reload());
        this.fileService.onDidFilesChange(event => {
            const relevant = event.changes.some(change => {
                const path = change.resource.path.toString();
                return path.endsWith(DUCK_SHEET_SUFFIX) || (path.includes(`/${NPC_FOLDER}/`) && path.endsWith(QUEST_EXTENSION));
            });
            if (relevant) {
                this.reload();
            }
        });
        this.reload();
    }

    ready(): Promise<void> {
        return this.loading ?? this.reload();
    }

    async root(): Promise<URI | undefined> {
        const roots = await this.workspaceService.roots;
        return roots[0]?.resource;
    }

    reload(): Promise<void> {
        this.loading = this.doReload().then(() => this.onDidChangeEmitter.fire());
        return this.loading;
    }

    protected async doReload(): Promise<void> {
        const root = await this.root();
        if (!root) {
            this._party = [];
            this._npcs = [];
            return;
        }
        const [party, npcs] = await Promise.all([this.loadParty(root), this.loadNpcs(root)]);
        this._party = party;
        this._npcs = npcs;
    }

    protected async listFiles(folder: URI, suffix: string): Promise<URI[]> {
        try {
            const stat = await this.fileService.resolve(folder);
            return (stat.children ?? [])
                .filter(child => child.isFile && child.name.endsWith(suffix))
                .map(child => child.resource)
                .sort((a, b) => a.path.base.localeCompare(b.path.base));
        } catch {
            return [];
        }
    }

    protected async loadParty(root: URI): Promise<PartyMember[]> {
        const uris = await this.listFiles(root.resolve(PARTY_FOLDER), DUCK_SHEET_SUFFIX);
        const members = await Promise.all(uris.map(async uri => {
            try {
                const sheet = JSON.parse((await this.fileService.read(uri)).value) as DuckSheet;
                return [{ uri, sheet }];
            } catch {
                return [];
            }
        }));
        return members.flat();
    }

    protected async loadNpcs(root: URI): Promise<NpcDossier[]> {
        const uris = await this.listFiles(root.resolve(NPC_FOLDER), QUEST_EXTENSION);
        return Promise.all(uris.map(async uri => {
            const content = (await this.fileService.read(uri)).value;
            const slug = uri.path.name;
            const name = /^#\s+(.+)$/m.exec(content)?.[1].trim() ?? slugToName(slug);
            const tagline = /^>\s*(.+)$/m.exec(content)?.[1].trim() ?? '';
            return { slug, uri, name, tagline, content };
        }));
    }

    findNpc(slugOrName: string): NpcDossier | undefined {
        const key = slugOrName.toLowerCase().replace(/^@/, '').trim();
        return this._npcs.find(npc => npc.slug === key || npc.name.toLowerCase() === key)
            ?? this._npcs.find(npc => npc.name.toLowerCase().includes(key) || npc.slug.includes(key.replace(/\s+/g, '-')));
    }

    async saveSheet(uri: URI, sheet: DuckSheet): Promise<void> {
        await this.fileService.write(uri, JSON.stringify(sheet, undefined, 2) + '\n');
    }
}
