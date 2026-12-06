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
import { FrontendApplicationContribution } from '@theia/core/lib/browser';
import { MonacoThemingService } from '@theia/monaco/lib/browser/monaco-theming-service';

export const POND_THEME_ID = 'quest-forge-pond';

const pond = {
    deep: '#0b1c21',
    water: '#10262c',
    shallows: '#16343b',
    reeds: '#1d434b',
    mist: '#9fb9b4',
    foam: '#e6efe9',
    duck: '#f6c344',
    beak: '#f08a24',
    lily: '#e98ca8',
    moss: '#86c06c',
    sky: '#7cc4e4',
    danger: '#ff6b5b'
};

/** "Pond at Dusk": deep water, reed greens and duck-yellow highlights. */
export const POND_THEME = {
    id: POND_THEME_ID,
    label: 'Pond at Dusk (Quest Forge)',
    uiTheme: 'vs-dark' as const,
    json: {
        type: 'dark',
        colors: {
            'foreground': pond.foam,
            'focusBorder': pond.duck,
            'textLink.foreground': pond.sky,
            'textLink.activeForeground': pond.duck,
            'selection.background': '#f6c34444',
            'widget.shadow': '#00000088',
            'editor.background': pond.water,
            'editor.foreground': pond.foam,
            'editor.lineHighlightBackground': '#16343b88',
            'editor.selectionBackground': '#f6c34433',
            'editorCursor.foreground': pond.duck,
            'editorLineNumber.foreground': '#4d7069',
            'editorLineNumber.activeForeground': pond.duck,
            'editorCodeLens.foreground': '#c8a95a',
            'editorHoverWidget.background': pond.deep,
            'editorHoverWidget.border': pond.reeds,
            'editorWidget.background': pond.deep,
            'editorError.foreground': pond.danger,
            'editorWarning.foreground': pond.beak,
            'editorInfo.foreground': pond.sky,
            'editorGroupHeader.tabsBackground': pond.deep,
            'tab.activeBackground': pond.water,
            'tab.inactiveBackground': pond.deep,
            'tab.activeForeground': pond.foam,
            'tab.inactiveForeground': pond.mist,
            'tab.activeBorderTop': pond.duck,
            'tab.border': pond.deep,
            'sideBar.background': pond.deep,
            'sideBar.foreground': pond.foam,
            'sideBarTitle.foreground': pond.duck,
            'sideBarSectionHeader.background': pond.shallows,
            'activityBar.background': '#08161a',
            'activityBar.foreground': pond.duck,
            'activityBar.inactiveForeground': '#5f827b',
            'activityBar.activeBorder': pond.duck,
            'activityBarBadge.background': pond.beak,
            'activityBarBadge.foreground': '#1a1205',
            'titleBar.activeBackground': '#08161a',
            'titleBar.activeForeground': pond.foam,
            'menubar.selectionBackground': pond.reeds,
            'menu.background': pond.deep,
            'menu.selectionBackground': pond.reeds,
            'statusBar.background': pond.duck,
            'statusBar.foreground': '#2a1d00',
            'statusBar.noFolderBackground': pond.duck,
            'statusBarItem.hoverBackground': '#ffd96e',
            'panel.background': pond.deep,
            'panel.border': pond.reeds,
            'panelTitle.activeBorder': pond.duck,
            'panelTitle.activeForeground': pond.foam,
            'list.activeSelectionBackground': pond.reeds,
            'list.activeSelectionForeground': pond.foam,
            'list.inactiveSelectionBackground': pond.shallows,
            'list.hoverBackground': '#16343b99',
            'list.highlightForeground': pond.duck,
            'button.background': pond.duck,
            'button.foreground': '#2a1d00',
            'button.hoverBackground': '#ffd96e',
            'button.secondaryBackground': pond.reeds,
            'button.secondaryForeground': pond.foam,
            'button.secondaryHoverBackground': '#28575f',
            'input.background': pond.shallows,
            'input.border': pond.reeds,
            'input.foreground': pond.foam,
            'dropdown.background': pond.shallows,
            'badge.background': pond.beak,
            'badge.foreground': '#1a1205',
            'quickInput.background': pond.deep,
            'scrollbarSlider.background': '#1d434b88',
            'scrollbarSlider.hoverBackground': '#28575fbb',
            'terminal.foreground': pond.foam
        },
        tokenColors: [
            { settings: { foreground: pond.foam } },
            { scope: ['punctuation.definition.heading'], settings: { foreground: '#7a5f1c' } },
            { scope: ['markup.heading'], settings: { foreground: pond.duck, fontStyle: 'bold' } },
            { scope: ['keyword.control.encounter'], settings: { foreground: pond.danger, fontStyle: 'bold' } },
            { scope: ['entity.name.section.encounter'], settings: { foreground: '#ff9c8f', fontStyle: 'bold' } },
            { scope: ['markup.quote'], settings: { foreground: pond.mist, fontStyle: 'italic' } },
            { scope: ['constant.numeric.dice'], settings: { foreground: pond.beak, fontStyle: 'bold' } },
            { scope: ['constant.numeric'], settings: { foreground: pond.beak } },
            { scope: ['keyword.other.dc', 'keyword.other.threat', 'keyword.operator'], settings: { foreground: pond.lily } },
            { scope: ['keyword.other.foes', 'keyword.other.label'], settings: { foreground: pond.sky, fontStyle: 'bold' } },
            { scope: ['entity.name.type.foe'], settings: { foreground: '#ffb3a8' } },
            { scope: ['variable.other.npc'], settings: { foreground: pond.moss, fontStyle: 'underline' } },
            { scope: ['markup.bold'], settings: { fontStyle: 'bold' } },
            { scope: ['markup.italic'], settings: { fontStyle: 'italic', foreground: '#cfe0d9' } },
            { scope: ['string.quoted'], settings: { foreground: '#d9e8a5' } },
            { scope: ['punctuation.definition.list'], settings: { foreground: pond.duck } },
            { scope: ['string'], settings: { foreground: '#d9e8a5' } },
            { scope: ['support.type.property-name', 'meta.object-literal.key'], settings: { foreground: pond.sky } }
        ]
    }
};

@injectable()
export class PondThemeContribution implements FrontendApplicationContribution {

    @inject(MonacoThemingService) protected readonly themingService: MonacoThemingService;

    initialize(): void {
        this.themingService.registerParsedTheme(POND_THEME);
    }
}
