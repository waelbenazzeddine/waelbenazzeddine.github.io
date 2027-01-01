---
title: Taharri
status: published
featured: true
order: 1
summary: Estimating missed zakat when historical financial records are incomplete.
description: I built Taharri to work with incomplete financial histories. Instead of assuming that old balances and dates are known, it lets users record observations, reconstruct missing periods and see how different assumptions affect their estimates. I documented the numerical methods and the religious questions that remain open.
repository: https://github.com/waelbenazzeddine/taharri
website: https://waelbenazzeddine.github.io/taharri/
warningShort: Calculation rules await independent scholarly review.
warning: Taharri has not been independently reviewed by a qualified Islamic scholar. Do not rely on its results as a definitive religious ruling.
logo:
  src: /assets/taharri-logo.svg
  alt: ''
image:
  src: /assets/taharri.webp
  alt: Taharri's worksheet for entering and reviewing historical financial information
  width: 1440
  height: 900
---

## Why I built it

Reconstructing several years of missed zakat can be difficult when old statements are missing. Dates and balances are often only partly known. I built Taharri to distinguish what someone remembers from what can be confirmed, and to make the effect of those uncertainties visible in the estimate.

A person might know the balance of an account at the beginning and end of a year, but have no statements in between. They may also remember making a payment without knowing its exact date. Treating the missing months as known values would produce a precise-looking answer that does not reflect the available information.

## How it works

The worksheet records balance observations, approximate dates and payments. It can propose balances using linear interpolation, piecewise-constant reconstruction or reported financial events. These proposals remain separate from the original observations.

The calculation uses fixed-point integer arithmetic and outward-rounded intervals for conversions. It compares alternative dates, reconstruction choices and payment-allocation scenarios without assigning a probability distribution to them. The result is an estimate under a chosen set of assumptions, accompanied by alternative scenarios. Those alternatives are not confidence intervals and are not statements about the likelihood of an outcome.

I chose fixed-point calculations to avoid unnecessary rounding drift when handling monetary values. The code and the assumptions are separate from the interface, and the calculation runs locally in the browser, without sending financial observations to a server.

## Limits

The estimator focuses on monetary savings in one calculation currency at a time. Missing balances, uncertain eligibility dates and historical price proxies can affect the estimates. The calculation policy and fiqh assumptions still await independent scholarly review.

The [calculation methods](https://github.com/waelbenazzeddine/taharri/blob/main/docs/MATHEMATICS.md), [known limitations](https://github.com/waelbenazzeddine/taharri/blob/main/docs/LIMITATIONS.md) and [questions awaiting scholarly review](https://github.com/waelbenazzeddine/taharri/blob/main/docs/SCHOLARLY_REVIEW.md) are documented in the repository.
