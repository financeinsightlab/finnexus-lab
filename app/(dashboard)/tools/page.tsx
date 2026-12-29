import RelatedJourney from '@/components/home/RelatedJourney';
import ToolsHubClient from '@/components/tools/ToolsHubClient';
import PromotionSlot from '@/components/promotions/PromotionSlot';
import ToolsSubNav from '@/components/hub-navigation/ToolsSubNav';

export type { Tool } from '@/lib/tools-registry';

/**
 * Tools hub. The interactive catalogue lives in a client component; the
 * promotion slots are rendered on the server and handed in as nodes so the
 * page stays cacheable and never fires per-page promotion API calls.
 */
export default function ToolsPage() {
  return (
    <>
      <ToolsSubNav
        title="Financial modelling &amp; analytics"
        subtitle="Find a calculator by name, or choose a category to narrow the list."
      />
      <RelatedJourney context="tools" />
      <ToolsHubClient
        topSlot={<PromotionSlot slot="TOOL_SECTION" path="/tools" />}
        bottomSlot={
          <>
            <PromotionSlot slot="CONTENT_BOTTOM" path="/tools" />
            <PromotionSlot slot="FOOTER" path="/tools" />
          </>
        }
      />
    </>
  );
}
