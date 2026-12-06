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
import { BackendApplicationContribution } from '@theia/core/lib/node/backend-application';
import { SampleCampaignContribution } from './sample-campaign-contribution.js';

export default new ContainerModule(bind => {
    bind(SampleCampaignContribution).toSelf().inSingletonScope();
    bind(BackendApplicationContribution).toService(SampleCampaignContribution);
});
