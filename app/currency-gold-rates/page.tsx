import React from 'react';
import CurrencyGoldRates from '@/components/tools/CurrencyGoldRates';
import AllToolsSEO from '../components/AllToolsSEO';

export const metadata = {
  title: "Live Currency Rates in Pakistan Today 2026 - USD to PKR, Gold & Bitcoin | AllToolsPK",
  description: "Live USD to PKR, EUR, GBP, SAR, AED, and 180+ countries currency rates in Pakistan today, plus live Gold 24K/22K/21K per tola, Silver, and Bitcoin BTC rates.",
  alternates: {
    canonical: "https://alltoolspk.com/currency-gold-rates",
  },
  robots: {
    index: true,
    follow: true,
    "max-image-preview": "large",
  },
};

export default function Page() {
  return (
    <>
      <CurrencyGoldRates />
      <AllToolsSEO
        toolName="Currency & Gold Rates"
        slug="/currency-gold-rates"
        keyword="Free Currency Gold Rate Pakistan"
        desc="Real-time interbank USD to PKR exchange rates and authentic 24K Sarafa gold prices per tola, 10 grams, and 1 gram in Pakistan."
      />
    </>
  );
}
