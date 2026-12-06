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
import { OutputChannelManager, OutputChannelSeverity } from '@theia/output/lib/browser/output-channel';
import { StatusBar, StatusBarAlignment } from '@theia/core/lib/browser/status-bar/status-bar';
import { DiceRoll, describeRoll, rollNotation } from '../../common/dice.js';
import { QuestForgeCommands } from '../quest-forge-commands.js';

export const DICE_LOG_CHANNEL = 'Dice Log';

/** Rolls dice and records every roll in the "Dice Log" output channel. */
@injectable()
export class DiceLog {

    @inject(OutputChannelManager) protected readonly outputChannelManager: OutputChannelManager;
    @inject(StatusBar) protected readonly statusBar: StatusBar;

    protected clearTimer: ReturnType<typeof setTimeout> | undefined;

    roll(notation: string, who?: string): DiceRoll | undefined {
        const result = rollNotation(notation);
        if (result) {
            this.record(result, who);
        }
        return result;
    }

    record(result: DiceRoll, who?: string): void {
        const channel = this.outputChannelManager.getChannel(DICE_LOG_CHANNEL);
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const prefix = who ? `${who}: ` : '';
        const severity = result.fumble ? OutputChannelSeverity.Warning : OutputChannelSeverity.Info;
        channel.appendLine(`[${time}] 🎲 ${prefix}${describeRoll(result)}`, severity);
        channel.show({ preserveFocus: true });
        this.flash(result, who);
    }

    /** Writes a free-text line, e.g. an initiative summary. */
    note(text: string): void {
        const channel = this.outputChannelManager.getChannel(DICE_LOG_CHANNEL);
        channel.appendLine(text);
        channel.show({ preserveFocus: true });
    }

    show(): void {
        this.outputChannelManager.getChannel(DICE_LOG_CHANNEL).show({ preserveFocus: false });
    }

    protected flash(result: DiceRoll, who?: string): void {
        const icon = result.critical ? '$(star-full)' : result.fumble ? '$(flame)' : '$(symbol-numeric)';
        this.statusBar.setElement('questforge-last-roll', {
            text: `${icon} ${who ? who + ' ' : ''}${result.expression.text} = ${result.total}`,
            tooltip: describeRoll(result),
            alignment: StatusBarAlignment.RIGHT,
            priority: 200,
            command: QuestForgeCommands.SHOW_DICE_LOG.id
        });
        if (this.clearTimer) {
            clearTimeout(this.clearTimer);
        }
        this.clearTimer = setTimeout(() => this.statusBar.removeElement('questforge-last-roll'), 8000);
    }
}
