import { MAIN_MENU_BAR } from '@theia/core/lib/common';

export namespace QuestForgeMenus {
    export const QUEST = [...MAIN_MENU_BAR, '6_quest'];
    export const DICE = [...QUEST, '1_dice'];
    export const INITIATIVE = [...QUEST, '2_initiative'];
    export const AI = [...QUEST, '3_ai'];
}
