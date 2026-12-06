// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

import { ContainerModule } from '@theia/core/shared/inversify';
import { bindViewContribution, FrontendApplicationContribution, OpenHandler, WidgetFactory } from '@theia/core/lib/browser';
import { CommandContribution, MenuContribution } from '@theia/core/lib/common';
import { PreferenceContribution } from '@theia/core/lib/common/preferences';
import { KeybindingContribution } from '@theia/core/lib/browser/keybinding';
import { LanguageGrammarDefinitionContribution } from '@theia/monaco/lib/browser/textmate';
import { Agent, bindToolProvider } from '@theia/ai-core/lib/common';
import { ChatAgent } from '@theia/ai-chat/lib/common';

import { CampaignService } from './campaign-service.js';
import { DiceLog } from './dice/dice-log.js';
import { QuestGrammarContribution } from './language/quest-grammar-contribution.js';
import { QuestLanguageFeatures } from './language/quest-language-features.js';
import { EncounterValidator } from './validator/encounter-validator.js';
import { InitiativeTracker } from './initiative/initiative-tracker.js';
import { InitiativeWidget } from './initiative/initiative-widget.js';
import { InitiativeContribution } from './initiative/initiative-contribution.js';
import { DuckSheetWidget, DuckSheetWidgetOptions } from './sheets/duck-sheet-widget.js';
import { DuckSheetOpenHandler } from './sheets/duck-sheet-open-handler.js';
import { NpcAgent } from './npc/npc-agent.js';
import { GetNpcDossierTool, GetPartyTool, ListNpcsTool, RollDiceTool } from './npc/npc-tools.js';
import { PondThemeContribution } from './branding/pond-theme.js';
import { QuestForgeContribution } from './quest-forge-contribution.js';
import { AiSettingsNoteContribution } from './ai-settings-note.js';

import '../../src/browser/style/index.css';

export default new ContainerModule(bind => {
    // Campaign data shared by every feature
    bind(CampaignService).toSelf().inSingletonScope();

    // Branding: the "Pond at Dusk" theme, the Quest menu and first-start layout
    bind(PondThemeContribution).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(PondThemeContribution);
    bind(QuestForgeContribution).toSelf().inSingletonScope();
    for (const id of [FrontendApplicationContribution, CommandContribution, MenuContribution, KeybindingContribution]) {
        bind(id).toService(QuestForgeContribution);
    }

    // Dice: rolling, the Dice Log output channel
    bind(DiceLog).toSelf().inSingletonScope();

    // The .quest language: grammar, hovers, code lenses, completion
    bind(QuestGrammarContribution).toSelf().inSingletonScope();
    bind(LanguageGrammarDefinitionContribution).toService(QuestGrammarContribution);
    bind(QuestLanguageFeatures).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(QuestLanguageFeatures);

    // Encounter validator -> Problems view
    bind(EncounterValidator).toSelf().inSingletonScope();
    bind(FrontendApplicationContribution).toService(EncounterValidator);

    // Initiative tracker view and status bar
    bind(InitiativeTracker).toSelf().inSingletonScope();
    bind(InitiativeWidget).toSelf();
    bind(WidgetFactory).toDynamicValue(ctx => ({
        id: InitiativeWidget.ID,
        createWidget: () => ctx.container.get(InitiativeWidget)
    })).inSingletonScope();
    bindViewContribution(bind, InitiativeContribution);
    bind(FrontendApplicationContribution).toService(InitiativeContribution);

    // Duck sheets: a form editor for *.duck.json
    bind(DuckSheetOpenHandler).toSelf().inSingletonScope();
    bind(OpenHandler).toService(DuckSheetOpenHandler);
    bind(WidgetFactory).toDynamicValue(ctx => ({
        id: DuckSheetWidget.ID,
        createWidget: (options: DuckSheetWidgetOptions) => {
            const child = ctx.container.createChild();
            child.bind(DuckSheetWidgetOptions).toConstantValue(options);
            child.bind(DuckSheetWidget).toSelf();
            return child.get(DuckSheetWidget);
        }
    })).inSingletonScope();

    // Theia AI: the @NPC agent and its tools
    bindToolProvider(ListNpcsTool, bind);
    bindToolProvider(GetNpcDossierTool, bind);
    bindToolProvider(GetPartyTool, bind);
    bindToolProvider(RollDiceTool, bind);
    bind(AiSettingsNoteContribution).toSelf().inSingletonScope();
    bind(PreferenceContribution).toService(AiSettingsNoteContribution);
    bind(NpcAgent).toSelf().inSingletonScope();
    bind(Agent).toService(NpcAgent);
    bind(ChatAgent).toService(NpcAgent);
});
