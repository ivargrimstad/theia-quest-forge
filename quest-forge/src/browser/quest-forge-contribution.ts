import { inject, injectable } from '@theia/core/shared/inversify';
import { ApplicationShell, FrontendApplicationContribution, KeybindingContribution, KeybindingRegistry, QuickInputService } from '@theia/core/lib/browser';
import { CommandContribution, CommandRegistry, MenuContribution, MenuModelRegistry, MessageService } from '@theia/core/lib/common';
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
    }

    registerMenus(menus: MenuModelRegistry): void {
        menus.registerSubmenu(QuestForgeMenus.QUEST, 'Quest');
        menus.registerMenuAction(QuestForgeMenus.DICE, { commandId: QuestForgeCommands.ROLL.id, order: 'a' });
        menus.registerMenuAction(QuestForgeMenus.DICE, { commandId: QuestForgeCommands.SHOW_DICE_LOG.id, order: 'b' });
    }

    registerKeybindings(keybindings: KeybindingRegistry): void {
        keybindings.registerKeybinding({ command: QuestForgeCommands.ROLL.id, keybinding: 'ctrlcmd+alt+r' });
    }
}
