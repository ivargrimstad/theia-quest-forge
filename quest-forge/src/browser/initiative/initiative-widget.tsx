// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

import * as React from '@theia/core/shared/react';
import { inject, injectable, postConstruct } from '@theia/core/shared/inversify';
import { ReactWidget } from '@theia/core/lib/browser/widgets/react-widget';
import { CommandService } from '@theia/core/lib/common';
import { Combatant, InitiativeTracker } from './initiative-tracker.js';
import { QuestForgeCommands } from '../quest-forge-commands.js';

/** The initiative tracker view: who acts when, and how many feathers they have left. */
@injectable()
export class InitiativeWidget extends ReactWidget {

    static readonly ID = 'questforge.initiative';
    static readonly LABEL = 'Initiative';

    @inject(InitiativeTracker) protected readonly tracker: InitiativeTracker;
    @inject(CommandService) protected readonly commands: CommandService;

    @postConstruct()
    protected init(): void {
        this.id = InitiativeWidget.ID;
        this.title.label = InitiativeWidget.LABEL;
        this.title.caption = 'Initiative Tracker';
        this.title.iconClass = 'codicon codicon-list-ordered';
        this.title.closable = true;
        this.addClass('qf-initiative');
        this.toDispose.push(this.tracker.onDidChange(() => this.update()));
        this.update();
    }

    protected render(): React.ReactNode {
        const { tracker } = this;
        return <div className='qf-initiative-root'>
            <div className='qf-initiative-header'>
                <div className='qf-initiative-title'>
                    {tracker.encounterName ? <span className='qf-encounter-name'>{tracker.encounterName}</span> : <span>No battle yet</span>}
                    {tracker.round > 0 && <span className='qf-round'>Round {tracker.round}</span>}
                </div>
                <div className='qf-initiative-actions'>
                    {this.button('Add party', 'organization', QuestForgeCommands.ADD_PARTY.id)}
                    {this.button('Roll', 'symbol-numeric', QuestForgeCommands.ROLL_INITIATIVE.id, tracker.combatants.length === 0)}
                    {this.button('Next turn', 'debug-continue', QuestForgeCommands.NEXT_TURN.id, tracker.combatants.length === 0, true)}
                    {this.button('Clear', 'clear-all', QuestForgeCommands.CLEAR_INITIATIVE.id, tracker.combatants.length === 0)}
                </div>
            </div>
            {tracker.combatants.length === 0
                ? <div className='qf-empty'>
                    <div className='qf-empty-duck'>🦆</div>
                    <p>The pond is calm.</p>
                    <p>Click <b>⚔️ Start encounter</b> above an encounter in a <code>.quest</code> file, or add the party.</p>
                </div>
                : <ol className='qf-combatants'>{tracker.combatants.map((c, index) => this.renderCombatant(c, index))}</ol>}
        </div>;
    }

    protected button(label: string, icon: string, command: string, disabled = false, primary = false): React.ReactNode {
        return <button className={`theia-button ${primary ? '' : 'secondary'} qf-button`} disabled={disabled}
            title={label} onClick={() => this.commands.executeCommand(command)}>
            <i className={`codicon codicon-${icon}`} /> {label}
        </button>;
    }

    protected renderCombatant(c: Combatant, index: number): React.ReactNode {
        const active = this.tracker.round > 0 && index === this.tracker.turn;
        const out = c.hp <= 0;
        const pct = Math.round(100 * c.hp / Math.max(1, c.maxHp));
        const hpClass = pct > 60 ? 'good' : pct > 25 ? 'hurt' : 'critical';
        const damage = (e: React.MouseEvent, sign: number) => this.tracker.adjustHp(c.id, sign * (e.shiftKey ? 5 : 1));
        return <li key={c.id} className={`qf-combatant qf-${c.kind} ${active ? 'qf-active' : ''} ${out ? 'qf-out' : ''}`}>
            <span className='qf-init' title='Initiative'>{c.initiative ?? '–'}</span>
            <span className='qf-emoji'>{out ? (c.kind === 'duck' ? '😵' : '💥') : c.emoji}</span>
            <div className='qf-body'>
                <div className='qf-name-row'>
                    <span className='qf-name' title={c.name}>{c.name}</span>
                    {active && <span className='qf-turn-badge'>turn</span>}
                    <button className='qf-icon-btn qf-remove' title='Remove' onClick={() => this.tracker.remove(c.id)}><i className='codicon codicon-close' /></button>
                </div>
                <div className='qf-hp-row'>
                    <button className='qf-icon-btn' title='Damage (shift: 5)' onClick={e => damage(e, -1)}><i className='codicon codicon-remove' /></button>
                    <div className={`qf-hp-bar ${hpClass}`} title={`${c.hp}/${c.maxHp} HP`}><div style={{ width: `${pct}%` }} /></div>
                    <button className='qf-icon-btn' title='Heal (shift: 5)' onClick={e => damage(e, 1)}><i className='codicon codicon-add' /></button>
                    <span className='qf-hp-text'>{c.hp}/{c.maxHp}</span>
                </div>
            </div>
        </li>;
    }
}
