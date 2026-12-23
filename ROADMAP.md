# Roadmap: scenarios not yet covered

Backlog of scenarios and features. Tick an item when it lands, and keep tests and sources in step (see AGENTS.md).

## A. Same countries, missing variants
- [x] Belgium, plain employee (`be-employee`), with the expat regime as an option
- [x] Belgium, self-employed side activity (`be-self-side`)
- [x] Belgium, starter: reduced minimum base as a regime on `be-self`
- [x] Belgium, SRL extras: IPT (individual pension commitment) and company car in `be-srl`. The reduced-rate minimum director pay and the 18 % / 30 % dividend withholding were already there.
- [x] Belgium, SRL: PLCI, meal vouchers, home-office allowance, copyright income (software, from 2026), and a plan over several years with the liquidation reserve
- [ ] Belgium, SRL: the minimum director pay is indexed every year; put in the 2027 figure once published
- [x] Belgium, expat regime on more than the EOR scenario (`be-employee`)
- [x] Spain, tarifa plana as a documented regime; the income-based RETA brackets were already in `es-autonomo`
- [x] Italy, impatriati regime on `it-srl` (it was already on `it-ordinario` and `eor-it`)

## B. Cross-cutting situations
Optional blocks inside the scenarios (zero until filled in), for Belgium, Spain and Italy. Figures marked secondary in the sources need checking against the official text.
- [x] Equity pay (RSUs, options) from a foreign employer: value at vesting taxed as pay, optional social contributions; the later sale goes under capital gains. Not done: option-specific rules (Belgian stock options law).
- [x] Foreign currency: contract salary in another currency with an exchange rate (EOR scenarios), and a line for a 10 % rate move. Entries in other currencies were already supported.
- [~] Employee plus freelance, moving mid-year: Italy INPS rate 24 % when insured elsewhere (both Italian self-employed scenarios) and a 183-day residence check. Not done: Spanish pluriactividad rebate, splitting the year's income between two countries.
- [~] Cross-border: credit for income tax paid abroad. Not done: A1 certificate (social security of another country), treaty exemption with progression.
- [~] Household: Belgium children (tax-free amounts), Spain joint return, Italy family credit entered by hand. Not done: Belgian conjugal quotient, Spanish spouse and ascendant minimums, computed Italian dependants credits.
- [x] Pension and savings: Belgium pension savings (not long-term savings), Spain individual pension plan, Italy supplementary pension fund. Not done: employer contributions to Spanish company plans.
- [~] Other income: rental, dividends and interest, capital gains (and crypto at a rate you set). Not done: platform and sharing-economy income, the Belgian cadastral calculation, Italian government bonds at 12.5 %.
- [~] Irregular income and time off: replacement income per month. Not done: weakest-month figure from the books.
- [x] Benefits in kind (see section A): company car, meal vouchers, group insurance, IPT, home-office allowance, and the Spanish and Italian equivalents. Not done: Belgian eco-vouchers, Spanish flexible-pay plans.

## C. Other countries
Netherlands (ZZP, BV, 30 % ruling), Germany, France, Portugal, Ireland, Luxembourg, Switzerland, UK, Estonia, UAE, US.

## D. Features
- [x] Compare mode: scenarios side by side, with a break-even chart (Compare page)
- [x] Sensitivity table: what you keep at several income levels (the chart's table view)
- [ ] Year selector with a rate set per year
