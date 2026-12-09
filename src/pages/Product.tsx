import EnquiryForm from '../components/EnquiryForm';
import { Slot, Unavailable } from '../components/ui';
import { useLive } from '../lib/after';
import type { PageProps } from '../routes';

export default function Product({ data }: PageProps) {
  const live = useLive();
  if (data.failed) return <div className="wrap page-head"><h1 tabIndex={-1} className="sr-only">Product</h1><Unavailable what="This product" /></div>;
  return (
    <>
      <Slot name="hero" html={data.slots.hero} className="wrap prod-hero" />
      <Slot name="details" html={data.slots.details} className="wrap prod" />
      <section className="sec sec-bunker" id="request-pricing" tabIndex={-1} aria-labelledby="rp-h">
        <div className="wrap ask"><h2 id="rp-h">Request Pricing</h2><div className="ask-form">{live && data.json && <EnquiryForm form="pricing" product={data.json.slug} productName={data.json.name} />}</div></div>
      </section>
    </>
  );
}
