// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

import { Command } from '@theia/core/lib/common';

const category = 'Quest Forge';

export namespace QuestForgeCommands {
    export const ROLL: Command = { id: 'questforge.roll', category, label: 'Roll Dice…' };
    export const START_ENCOUNTER: Command = { id: 'questforge.startEncounter', category, label: 'Start Encounter' };
    export const ADD_PARTY: Command = { id: 'questforge.initiative.addParty', category, label: 'Add Party to Initiative' };
    export const ROLL_INITIATIVE: Command = { id: 'questforge.initiative.roll', category, label: 'Roll Initiative' };
    export const NEXT_TURN: Command = { id: 'questforge.initiative.next', category, label: 'Next Turn' };
    export const CLEAR_INITIATIVE: Command = { id: 'questforge.initiative.clear', category, label: 'Clear Initiative' };
    export const SHOW_INITIATIVE: Command = { id: 'questforge.initiative.show', category, label: 'Show Initiative Tracker' };
    export const SET_ANTHROPIC_KEY: Command = { id: 'questforge.setAnthropicApiKey', category, label: 'Set Anthropic API Key…' };
    export const SHOW_DICE_LOG: Command = { id: 'questforge.diceLog.show', category, label: 'Show Dice Log' };
}
