// *****************************************************************************
// Copyright (C) 2026 Ivar Grimstad and others.
//
// This program and the accompanying materials are made available under the
// terms of the Eclipse Public License v. 2.0 which is available at
// https://www.eclipse.org/legal/epl-2.0.
//
// SPDX-License-Identifier: EPL-2.0
// *****************************************************************************

import { injectable } from '@theia/core/shared/inversify';
import { WidgetOpenHandler } from '@theia/core/lib/browser';
import URI from '@theia/core/lib/common/uri';
import { DUCK_SHEET_SUFFIX } from '../../common/quest-model.js';
import { DuckSheetWidget, DuckSheetWidgetOptions } from './duck-sheet-widget.js';

/** Opens `*.duck.json` files in the duck sheet form instead of the text editor. */
@injectable()
export class DuckSheetOpenHandler extends WidgetOpenHandler<DuckSheetWidget> {

    readonly id = DuckSheetWidget.ID;
    readonly label = 'Duck Sheet';

    canHandle(uri: URI): number {
        return uri.path.base.endsWith(DUCK_SHEET_SUFFIX) ? 500 : 0;
    }

    protected createWidgetOptions(uri: URI): DuckSheetWidgetOptions {
        return { uri: uri.withoutFragment().toString() };
    }
}
