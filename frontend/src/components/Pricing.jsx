import { PRICES, formatINR } from '../catalog';

export default function Pricing() {
  return (
    <section className="wrap block" id="pricing">
      <h2>Pricing</h2>
      <div className="plans">
        <article><h3>Single image</h3><strong>{formatINR(PRICES.single)}</strong> onwards<p>One image, from small to XL, with a standard or extended licence.</p></article>
        <article><h3>Image pack</h3><strong>{formatINR(PRICES.pack)}</strong> for {PRICES.packSize} images<p>Pick any size and use your downloads within 12 months.</p></article>
        <article><h3>Subscription</h3><strong>{formatINR(PRICES.subscription)}</strong> per month<p>{PRICES.subscriptionDownloads} downloads each month. Unused credits roll over for one month.</p></article>
      </div>
      <p className="note">Prices exclude GST. This preview archive offers free watermarked downloads only.</p>
      <div id="licensing">
        <h2>Licensing</h2>
        <div>
          <details open><summary>How can I try an image?</summary><p>Open an image and choose Download preview. Use the watermarked copy to try a layout or share a draft with your team. For published work you’ll need a licensed original.</p></details>
          <details><summary>What does a standard licence cover?</summary><p>Use images in websites, advertising and printed marketing material. Choose an extended licence for merchandise or products for resale.</p></details>
          <details><summary>Where do I find my saved images?</summary><p>Use the heart on any image to add it to Saved. Your picks and download history stay in this browser on this device.</p></details>
        </div>
      </div>
    </section>
  );
}
