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
import { BackendApplicationContribution } from '@theia/core/lib/node/backend-application';
import { existsSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { SAMPLE_CAMPAIGN_HOME_PATH } from '../common/sample-campaign.js';

/**
 * The desktop app ships the sample campaign inside the app bundle, which is
 * read-only. On first launch, copy it to ~/Documents/Quest Forge so the game
 * master can edit it. The browser app has no bundled copy, so this is a no-op.
 */
@injectable()
export class SampleCampaignContribution implements BackendApplicationContribution {

    async initialize(): Promise<void> {
        const source = this.bundledCampaign();
        const target = join(homedir(), SAMPLE_CAMPAIGN_HOME_PATH);
        if (!source || existsSync(target)) {
            return;
        }
        try {
            await cp(source, target, { recursive: true, errorOnExist: false, force: false });
            console.info(`Quest Forge: copied the sample campaign to ${target}`);
        } catch (e) {
            console.error('Quest Forge: could not copy the sample campaign', e);
        }
    }

    protected bundledCampaign(): string | undefined {
        const candidates = [
            process.env.QUEST_FORGE_SAMPLE_CAMPAIGN,
            // Set by Electron, also in the backend process: <App>.app/Contents/Resources
            (process as NodeJS.Process & { resourcesPath?: string }).resourcesPath
                ? join((process as NodeJS.Process & { resourcesPath: string }).resourcesPath, 'campaign')
                : undefined
        ];
        return candidates.find(dir => dir && existsSync(join(dir, 'README.quest')));
    }
}
