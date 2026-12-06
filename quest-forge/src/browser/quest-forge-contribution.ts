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
import { ApplicationShell, FrontendApplicationContribution, KeybindingContribution, KeybindingRegistry, QuickInputService } from '@theia/core/lib/browser';
import { CommandContribution, CommandRegistry, MenuContribution, MenuModelRegistry, MessageService } from '@theia/core/lib/common';
import { PreferenceScope, PreferenceService } from '@theia/core/lib/common/preferences';
import { ANTHROPIC_API_KEY_PREF } from './ai-settings-note.js';
import { EditorManager } from '@theia/editor/lib/browser';
import { FileService } from '@theia/filesystem/lib/browser/file-service';
import { WorkspaceService } from '@theia/workspace/lib/browser';
import { EnvVariablesServer } from '@theia/core/lib/common/env-variables';
import URI from '@theia/core/lib/common/uri';
import { SAMPLE_CAMPAIGN_HOME_PATH } from '../common/sample-campaign.js';
import { parseDice } from '../common/dice.js';
import { CampaignService } from './campaign-service.js';
import { DiceLog } from './dice/dice-log.js';
import { QuestForgeCommands } from './quest-forge-commands.js';
import { QuestForgeMenus } from './quest-forge-menus.js';

/** The session notes opened the first time the app starts. */
const START_FILES = ['sessions/01-the-great-breadcrumb-heist.quest', 'README.quest'];

@injectable()
export class QuestForgeContribution implements FrontendApplicationContribution, CommandContribution, MenuContribution, KeybindingContribution {

    @inject(DiceLog) protected readonly diceLog: DiceLog;
    @inject(QuickInputService) protected readonly quickInput: QuickInputService;
    @inject(MessageService) protected readonly messages: MessageService;
    @inject(EditorManager) protected readonly editorManager: EditorManager;
    @inject(FileService) protected readonly fileService: FileService;
    @inject(CampaignService) protected readonly campaign: CampaignService;
    @inject(ApplicationShell) protected readonly shell: ApplicationShell;
    @inject(WorkspaceService) protected readonly workspaceService: WorkspaceService;
    @inject(EnvVariablesServer) protected readonly envServer: EnvVariablesServer;
    @inject(PreferenceService) protected readonly preferences: PreferenceService;

    protected lastNotation = 'd20';

    async onStart(): Promise<void> {
        await this.openSampleCampaignIfNoWorkspace();
    }

    /**
     * The desktop app starts without a folder argument. If no workspace is open,
     * open the user's copy of the sample campaign (seeded by the backend).
     */
    protected async openSampleCampaignIfNoWorkspace(): Promise<void> {
        await this.workspaceService.roots;
        if (this.workspaceService.opened) {
            return;
        }
        const home = new URI(await this.envServer.getHomeDirUri());
        const sample = home.resolve(SAMPLE_CAMPAIGN_HOME_PATH);
        if (await this.fileService.exists(sample)) {
            this.workspaceService.open(sample, { preserveWindow: true });
        }
    }

    async initializeLayout(): Promise<void> {
        const root = await this.campaign.root();
        if (!root) {
            return;
        }
        for (const file of START_FILES) {
            const uri = root.resolve(file);
            if (await this.fileService.exists(uri)) {
                await this.editorManager.open(uri, { mode: 'activate' });
                break;
            }
        }
        // Show the campaign folder in the Explorer
        await this.shell.revealWidget('files');
    }

    registerCommands(registry: CommandRegistry): void {
        registry.registerCommand(QuestForgeCommands.ROLL, {
            execute: async (notation?: string, who?: string) => {
                const text = notation ?? await this.quickInput.input({
                    title: '🎲 Roll Dice',
                    prompt: 'Dice notation, e.g. d20+3, 2d6, 4d8-1, d% or 3dQ (Quack Die)',
                    value: this.lastNotation,
                    validateInput: async value => parseDice(value) ? undefined : 'That is not dice notation. Try d20+2.'
                });
                if (!text) {
                    return;
                }
                this.lastNotation = text;
                if (!this.diceLog.roll(text, who)) {
                    this.messages.warn(`"${text}" is not dice notation. Try something like 2d6+3.`);
                }
            }
        });
        registry.registerCommand(QuestForgeCommands.SHOW_DICE_LOG, { execute: () => this.diceLog.show() });
        registry.registerCommand(QuestForgeCommands.SET_ANTHROPIC_KEY, { execute: () => this.setAnthropicApiKey() });
    }

    /** Asks for the API key the @NPC agent needs and stores it in the user settings. */
    protected async setAnthropicApiKey(): Promise<void> {
        const hasKey = !!this.preferences.get<string>(ANTHROPIC_API_KEY_PREF);
        const key = await this.quickInput.input({
            title: 'Anthropic API Key',
            prompt: (hasKey ? 'A key is already set. Enter a new one to replace it, or leave empty to remove it. ' : '')
                + 'The key is saved in plain text in your user settings.',
            placeHolder: 'sk-ant-…',
            password: true,
            ignoreFocusLost: true
        });
        if (key === undefined) {
            return;
        }
        const value = key.trim();
        if (!value && !hasKey) {
            return;
        }
        await this.preferences.set(ANTHROPIC_API_KEY_PREF, value || undefined, PreferenceScope.User);
        this.messages.info(value
            ? 'Anthropic API key saved. Open the AI Chat and talk to an NPC.'
            : 'Anthropic API key removed.');
    }

    registerMenus(menus: MenuModelRegistry): void {
        menus.registerSubmenu(QuestForgeMenus.QUEST, 'Quest');
        menus.registerMenuAction(QuestForgeMenus.DICE, { commandId: QuestForgeCommands.ROLL.id, order: 'a' });
        menus.registerMenuAction(QuestForgeMenus.DICE, { commandId: QuestForgeCommands.SHOW_DICE_LOG.id, order: 'b' });
        menus.registerMenuAction(QuestForgeMenus.AI, { commandId: QuestForgeCommands.SET_ANTHROPIC_KEY.id, order: 'a' });
    }

    registerKeybindings(keybindings: KeybindingRegistry): void {
        keybindings.registerKeybinding({ command: QuestForgeCommands.ROLL.id, keybinding: 'ctrlcmd+alt+r' });
    }
}
