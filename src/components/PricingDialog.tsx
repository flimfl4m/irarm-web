import { Dialog } from './Dialog';
import EnquiryForm from './EnquiryForm';

export default function PricingDialog({ product, onClose }: { product: string; onClose: () => void }) {
  return (
    <Dialog title="Request Pricing" className="dlg-form" onClose={onClose}>
      <h2>Request Pricing</h2>
      <EnquiryForm form="pricing" product={product} />
    </Dialog>
  );
}
