# Roadmap: scenarios not yet covered

Backlog of scenarios and features. Tick an item when it lands, and keep tests and sources in step (see AGENTS.md).

## A. Same countries, missing variants
- [x] Belgium, plain employee (`be-employee`), with the expat regime as an option
- [x] Belgium, self-employed side activity (`be-self-side`)
- [x] Belgium, starter: reduced minimum base as a regime on `be-self`
- [x] Belgium, SRL extras: IPT (individual pension commitment) and company car in `be-srl`. The reduced-rate minimum director pay and the 18 % / 30 % dividend withholding were already there.
- [x] Belgium, expat regime on more than the EOR scenario (`be-employee`)
- [x] Spain, tarifa plana as a documented regime; the income-based RETA brackets were already in `es-autonomo`
- [x] Italy, impatriati regime on `it-srl` (it was already on `it-ordinario` and `eor-it`)

## B. Cross-cutting situations
- [ ] Equity pay (RSUs, options) from a foreign employer through an EOR
- [x] Foreign currency income (USD) with an exchange-rate value: entries in any currency with their rate, everything calculated in euros
- [ ] Employee plus freelance in one year; moving country mid-year
- [ ] Cross-border: live in one country, work or invoice in another (A1, treaties, EU B2B reverse charge)
- [ ] Household: spouse and dependants
- [ ] Pension and savings deductions (BE pension savings, ES plan de pensiones, IT previdenza complementare)
- [ ] Other income: rental, dividends and interest, crypto and capital gains, platform income
- [ ] Irregular income and time off; sickness or unemployment benefit
- [x] Benefits in kind: company car, meal vouchers, group insurance, home-office allowance (BE employee and EOR; ES and IT: meal tickets, health insurance or fringe benefits, company car; SRL and SL directors: car). Not done: Belgian eco-vouchers, Spanish flexible-pay plans, Italian welfare plans beyond the 1 000 / 2 000 € limit.

## C. Other countries
Netherlands (ZZP, BV, 30 % ruling), Germany, France, Portugal, Ireland, Luxembourg, Switzerland, UK, Estonia, UAE, US.

## D. Features
- [x] Compare mode: scenarios side by side, with a break-even chart (Compare page)
- [x] Sensitivity table: what you keep at several income levels (the chart's table view)
- [ ] Year selector with a rate set per year
