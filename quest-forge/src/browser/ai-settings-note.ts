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
import { PreferenceContribution, PreferenceSchemaService } from '@theia/core/lib/common/preferences';
import { AI_CONFIGURATION_OPEN_PREFERENCE_ID } from '@theia/ai-core/lib/browser/hide-ai-preferences-contribution';

/** The Anthropic API key preference, contributed by @theia/ai-anthropic. */
export const ANTHROPIC_API_KEY_PREF = 'ai-features.anthropic.AnthropicApiKey';

const NOTE = 'Quest Forge: set your Anthropic API key with **Quest → Set Anthropic API Key…**, or add '
    + '`"' + ANTHROPIC_API_KEY_PREF + '": "sk-ant-…"` to your user settings JSON '
    + '(**Preferences: Open Settings (JSON)**). The other AI settings can be edited there too.';

/**
 * Theia hides all AI preferences from the Settings editor and points to the AI
 * Configuration view from @theia/ai-ide, which Quest Forge does not include.
 * Rewrite that pointer so it explains how to configure AI in this app.
 */
@injectable()
export class AiSettingsNoteContribution implements PreferenceContribution {

    async initSchema(service: PreferenceSchemaService): Promise<void> {
        const patch = () => {
            const property = service.getSchemaProperty(AI_CONFIGURATION_OPEN_PREFERENCE_ID);
            if (property && property.markdownDescription !== NOTE) {
                service.updateSchemaProperty(AI_CONFIGURATION_OPEN_PREFERENCE_ID, { ...property, markdownDescription: NOTE });
            }
        };
        patch();
        // The placeholder may be registered after this contribution runs.
        service.onDidChangeSchema(patch);
    }
}
