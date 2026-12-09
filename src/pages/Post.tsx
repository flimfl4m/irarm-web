import { CtaBand, Slot, Unavailable } from '../components/ui';
import type { PageProps } from '../routes';

export default function Post({ data }: PageProps) {
  return (
    <>
      {data.failed ? <div className="wrap page-head"><h1 tabIndex={-1} className="sr-only">Article</h1><Unavailable what="This article" /></div> : <Slot name="body" html={data.slots.body} className="wrap post" />}
      <CtaBand />
    </>
  );
}
