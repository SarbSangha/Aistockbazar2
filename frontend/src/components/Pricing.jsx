import { useState } from 'react';
import { authApi } from '../api';
import { useAuth } from '../auth';
import { PRICES, formatINR } from '../catalog';
import { useStore } from '../store';

const per = (months) => (months === 12 ? 'year' : months === 1 ? 'month' : `${months} months`);

export default function Pricing() {
  const { offer } = useAuth();
  const plans = offer?.plans;
  return (
    <section className="wrap block" id="pricing">
      <h2>Pricing</h2>
      <div className="plans">
        <article>
          <h3>Single image</h3><strong>{formatINR(offer?.single_from_inr ?? PRICES.single)}</strong> onwards
          <p>One image, from small to XL, with a standard or extended licence.</p>
          <div className="plan-cta"><small>Online checkout for single images is coming soon. Until then, choose a pack.</small></div>
        </article>
        {plans ? plans.map((p) => <PlanCard key={p.slug} plan={p} />) : (
          <>
            <article><h3>Image pack</h3><strong>{formatINR(PRICES.pack)}</strong> for {PRICES.packSize} images<p>Pick any size and use your downloads within 12 months.</p></article>
            <article><h3>Subscription</h3><strong>{formatINR(PRICES.subscription)}</strong> per month<p>{PRICES.subscriptionDownloads} downloads each month. Unused credits roll over for one month.</p></article>
          </>
        )}
      </div>
      <p className="note">Prices exclude GST. Our team activates your plan as soon as your payment arrives; online checkout is coming soon.</p>
      <div id="licensing">
        <h2>Licensing</h2>
        <div>
          <details open><summary>How can I try an image?</summary><p>Open an image and choose Download preview. Use the watermarked copy to try a layout or share a draft with your team. For published work you’ll need a licensed original.</p></details>
          <details><summary>What does a standard licence cover?</summary><p>Use images in websites, advertising and printed marketing material. Choose an extended licence for merchandise or products for resale.</p></details>
          <details><summary>Where do I find my saved images?</summary><p>Use the heart on any image to add it to Saved. Your picks and preview history stay in this browser. Licensed images are kept in your account, so you can download them again from any device.</p></details>
        </div>
      </div>
    </section>
  );
}

function PlanCard({ plan }) {
  const { user, account, requireUser, refreshAccount, config } = useAuth();
  const { notify } = useStore();
  const [busy, setBusy] = useState(false);
  const pending = account?.requests?.find((r) => r.plan.slug === plan.slug);
  const current = account?.subscription?.plan?.slug === plan.slug;

  const ask = () => requireUser(async () => {
    setBusy(true);
    try {
      await authApi.requestPlan(plan.slug);
      await refreshAccount();
      notify('Request sent. We’ll be in touch about payment.', 3500);
    } catch (e) {
      notify(e.message, 3500);
    } finally {
      setBusy(false);
    }
  }, `Sign in or create a free account to choose ${plan.name}.`);

  return (
    <article className={plan.featured ? 'featured' : undefined}>
      <h3>{plan.name}</h3>
      <strong>{formatINR(plan.price_inr)}</strong>{' '}
      {plan.kind === 'subscription' ? `per ${per(plan.interval_months)}` : `for ${plan.credits} images`}
      <p>{plan.description || (plan.kind === 'subscription'
        ? `${plan.credits} downloads each ${per(plan.interval_months)}.`
        : `${plan.credits} downloads to use within ${Math.round(plan.validity_days / 30)} months.`)}</p>
      <div className="plan-cta">
        {current ? <small><b>Your current plan.</b></small>
          : pending ? <small><b>Requested.</b> {config.payment_instructions}</small>
            : (
              <button type="button" className={plan.featured ? 'yellow' : 'outline'} disabled={busy} onClick={ask}>
                {busy ? 'Sending…' : plan.kind === 'pack' ? 'Get this pack' : 'Choose this plan'}
              </button>
            )}
        {!user && !pending && <small>Free account needed. No payment online yet.</small>}
      </div>
    </article>
  );
}
