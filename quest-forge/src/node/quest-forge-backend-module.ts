import { ContainerModule } from '@theia/core/shared/inversify';
import { BackendApplicationContribution } from '@theia/core/lib/node/backend-application';
import { SampleCampaignContribution } from './sample-campaign-contribution.js';

export default new ContainerModule(bind => {
    bind(SampleCampaignContribution).toSelf().inSingletonScope();
    bind(BackendApplicationContribution).toService(SampleCampaignContribution);
});
