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
import { AbstractViewContribution, FrontendApplicationContribution, KeybindingRegistry } from '@theia/core/lib/browser';
import { StatusBar, StatusBarAlignment } from '@theia/core/lib/browser/status-bar/status-bar';
import { CommandRegistry, MenuModelRegistry } from '@theia/core/lib/common';
import { Foe } from '../../common/quest-model.js';
import { CampaignService } from '../campaign-service.js';
import { QuestForgeCommands } from '../quest-forge-commands.js';
import { QuestForgeMenus } from '../quest-forge-menus.js';
import { InitiativeTracker } from './initiative-tracker.js';
import { InitiativeWidget } from './initiative-widget.js';

@injectable()
export class InitiativeContribution extends AbstractViewContribution<InitiativeWidget> implements FrontendApplicationContribution {

    @inject(InitiativeTracker) protected readonly tracker: InitiativeTracker;
    @inject(CampaignService) protected readonly campaign: CampaignService;
    @inject(StatusBar) protected readonly statusBar: StatusBar;

    constructor() {
        super({
            widgetId: InitiativeWidget.ID,
            widgetName: InitiativeWidget.LABEL,
            defaultWidgetOptions: { area: 'right', rank: 100 },
            toggleCommandId: QuestForgeCommands.SHOW_INITIATIVE.id
        });
    }

    onStart(): void {
        this.tracker.onDidChange(() => this.updateStatusBar());
        this.updateStatusBar();
    }

    async initializeLayout(): Promise<void> {
        await this.openView({ activate: false, reveal: true });
    }

    override registerCommands(registry: CommandRegistry): void {
        super.registerCommands(registry);
        registry.registerCommand(QuestForgeCommands.START_ENCOUNTER, {
            execute: async (name?: string, foes?: Foe[]) => {
                await this.campaign.ready();
                this.tracker.startEncounter(name ?? 'Skirmish', foes ?? [], this.campaign.party.map(p => p.sheet));
                await this.openView({ activate: false, reveal: true });
            }
        });
        registry.registerCommand(QuestForgeCommands.ADD_PARTY, {
            execute: async () => {
                await this.campaign.ready();
                this.tracker.addParty(this.campaign.party.map(p => p.sheet));
                await this.openView({ reveal: true });
            }
        });
        registry.registerCommand(QuestForgeCommands.ROLL_INITIATIVE, { execute: () => this.tracker.rollInitiative() });
        registry.registerCommand(QuestForgeCommands.NEXT_TURN, { execute: () => this.tracker.nextTurn() });
        registry.registerCommand(QuestForgeCommands.CLEAR_INITIATIVE, { execute: () => this.tracker.clear() });
    }

    override registerMenus(menus: MenuModelRegistry): void {
        menus.registerMenuAction(QuestForgeMenus.INITIATIVE, { commandId: QuestForgeCommands.SHOW_INITIATIVE.id, label: 'Initiative Tracker', order: 'a' });
        menus.registerMenuAction(QuestForgeMenus.INITIATIVE, { commandId: QuestForgeCommands.ADD_PARTY.id, order: 'b' });
        menus.registerMenuAction(QuestForgeMenus.INITIATIVE, { commandId: QuestForgeCommands.ROLL_INITIATIVE.id, order: 'c' });
        menus.registerMenuAction(QuestForgeMenus.INITIATIVE, { commandId: QuestForgeCommands.NEXT_TURN.id, order: 'd' });
        menus.registerMenuAction(QuestForgeMenus.INITIATIVE, { commandId: QuestForgeCommands.CLEAR_INITIATIVE.id, order: 'e' });
    }

    override registerKeybindings(keybindings: KeybindingRegistry): void {
        super.registerKeybindings(keybindings);
        keybindings.registerKeybinding({ command: QuestForgeCommands.NEXT_TURN.id, keybinding: 'ctrlcmd+alt+n' });
    }

    protected updateStatusBar(): void {
        const active = this.tracker.active;
        if (!active) {
            this.statusBar.removeElement('questforge-turn');
            return;
        }
        this.statusBar.setElement('questforge-turn', {
            text: `$(list-ordered) Round ${this.tracker.round} · ${active.emoji} ${active.name}'s turn`,
            tooltip: 'Click for the next turn',
            alignment: StatusBarAlignment.LEFT,
            priority: 100,
            command: QuestForgeCommands.NEXT_TURN.id
        });
    }
}
