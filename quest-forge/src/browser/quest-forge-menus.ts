// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

import { MAIN_MENU_BAR } from '@theia/core/lib/common';

export namespace QuestForgeMenus {
    export const QUEST = [...MAIN_MENU_BAR, '6_quest'];
    export const DICE = [...QUEST, '1_dice'];
    export const INITIATIVE = [...QUEST, '2_initiative'];
    export const AI = [...QUEST, '3_ai'];
}
