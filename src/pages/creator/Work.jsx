import { Navigate, useSearchParams } from 'react-router-dom';
import WorkLayout from '../../components/work/WorkLayout';
import Campaigns from './Campaigns';
import Orders from './Orders';
import Pitch from './Pitch';
import { getWorkView } from '../../lib/work';

export default function CreatorWork() {
  const [params] = useSearchParams();
  const view = getWorkView(params.get('view'));
  if(params.get('view')==='messages')return <Navigate to="/creator/work?view=campaigns&inbox=all" replace/>;
  // Keep panels mounted: switching sections preserves filters and an unsent pitch.
  return <WorkLayout section={view}>
    <section hidden={view !== 'campaigns'} aria-labelledby="work-tab-campaigns"><Campaigns/></section>
    <section hidden={view !== 'orders'} aria-labelledby="work-tab-orders"><Orders/></section>
    <section hidden={view !== 'pitch'} aria-labelledby="work-tab-pitch"><Pitch/></section>
  </WorkLayout>;
}
