# Periodic Trends — Model

Educator-facing guide to the element dataset, extended periodic-table layout, Slater's rules and
trend anomalies. Architecture and UI design choices are in
[implementation-notes.md](./implementation-notes.md).

## Overview

Periodic Trends holds data for hydrogen to radon (`Z = 1–86`) across two screens — **Trends**
(heat-mapped periodic table, period/group/sawtooth plots and anomaly explanations for covalent
radius, first ionization energy, electron affinity and Pauling electronegativity) and **Shielding**
(shell diagram and step-by-step Slater's rules effective nuclear charge `Z_eff` for any chosen
electron) — showing hydrogen to krypton by default (`Z = 1–36`, periods 1–4). Preferences →
Simulation (or `?maxZ=54` / `?maxZ=86`) extends the table through xenon or radon (with `La–Lu` in a
detached row), and `?electronVolts=true` switches energies between `kJ/mol` and `eV`. Everything in
the model is static data plus Slater's rules; nothing evolves in time.

## Data

All values are in `src/common/model/ElementData.ts`.

| Quantity | Unit stored | Source | Notes |
|---|---|---|---|
| Atomic radius | pm | Single-bond covalent radii, B. Cordero et al., *Dalton Trans.* 2832 (2008) | Same table as MolScope. Mn, Fe, Co use the low-spin values. Noble-gas radii are estimated from very few compounds. |
| First ionization energy | eV | NIST Atomic Spectra Database (all 86, retrieved 2026-10-29) | Shown in kJ/mol (× 96.485 kJ mol⁻¹ eV⁻¹) unless the eV preference is on. |
| Electron affinity | eV | H–Kr: CRC Handbook, "Electron Affinities" (after Andersen, Haugen & Hotop, *J. Phys. Chem. Ref. Data* 28, 1511 (1999)). Rb–Rn: the same compilation updated with later photodetachment measurements (e.g. Hf, Lu, Ce, Pr, Nd, Tb, Ir, Os; Wikipedia "Electron affinity (data page)", 2026) | Pm, Sm, Ho and Er are calculated, not measured. Positive = energy released. He, Be, N, Ne, Mg, Ar, Mn, Zn, Kr, Cd, Xe, Yb, Hg and Rn have no stable anion and are stored as `UNBOUND`, displayed "< 0 (no stable anion)", coloured and plotted at 0 with a hollow marker. |
| Electronegativity | — | Pauling scale (CRC Handbook, via PubChem) | Undefined for He, Ne, Ar, Rn and Pm, Eu, Tb, Yb (grey cells, gaps in the graph). Kr = 3.00, Xe = 2.60. |

Ground-state configurations follow the aufbau order 1s 2s 2p 3s 3p 4s 3d 4p 5s 4d 5p 6s 4f 5d
6p, except (NIST) Cr `[Ar] 4s¹ 3d⁵`, Cu `[Ar] 4s¹ 3d¹⁰`, Nb `[Kr] 5s¹ 4d⁴`, Mo `[Kr] 5s¹ 4d⁵`,
Ru `[Kr] 5s¹ 4d⁷`, Rh `[Kr] 5s¹ 4d⁸`, Pd `[Kr] 4d¹⁰`, Ag `[Kr] 5s¹ 4d¹⁰`, La `[Xe] 6s² 5d¹`,
Ce `[Xe] 6s² 4f¹ 5d¹`, Gd `[Xe] 6s² 4f⁷ 5d¹`, Pt `[Xe] 6s¹ 4f¹⁴ 5d⁹` and Au
`[Xe] 6s¹ 4f¹⁴ 5d¹⁰`. Beyond krypton, configurations are displayed with a noble-gas core.

## Table layout beyond krypton

Through radon the table follows the OpenStax layout: the period-6 slot of group 3 is a "57–71"
placeholder, and La–Lu (15 elements) sit in a detached row starting under group 3. The
lanthanides belong to period 6 but to no group, so a whole-period selection of period 6 includes
them in Z order (32 elements), a drag across period 6 that spans the placeholder takes them in,
group 3 is Sc and Y only, and a drag that starts in the lanthanide row stays in it.

## Slater's rules

`src/common/model/Slater.ts`, after J. C. Slater, *Phys. Rev.* 36, 57 (1930).

Electrons are grouped (1s)(2s, 2p)(3s, 3p)(3d)(4s, 4p)(4d)(4f)(5s, 5p)(5d)(6s, 6p). For an
electron in an (ns, np) group:

- each other electron in the same group shields 0.35 (0.30 in 1s);
- each electron with principal quantum number n − 1 shields 0.85 (this includes 3d for 4s/4p,
  4d for 5s/5p and 5d for 6s/6p; 4f counts as n − 2 for 6s/6p and shields 1.00);
- each electron with n − 2 or lower shields 1.00.

For a d or f electron, each other electron in its group shields 0.35 and every electron in a
group to its left shields 1.00. Electrons in groups to the right of the target never shield.

Z<sub>eff</sub> = Z − S. The "outer electron" is in the last occupied Slater group, normally
(ns, np); for the d- and f-blocks that is usually the ns electron, removed first on ionisation.
Pd is the exception: [Kr] 4d¹⁰ has no 5s electron, so its target is 4d. The 36 core electrons
shield 1.00 each and its nine other 4d electrons shield 0.35 each: S = 39.15, Z<sub>eff</sub> = 6.85.

Worked examples (tested): N 2p 3.90, O 4.55, Cl 3p 6.10, K 4s 2.20, Fe 4s 3.75, Cu 4s 3.70,
Zn 4s 4.35, Zn 3d 8.85, Rb 5s 2.20, Pd 4d 6.85, Ag 5s 3.70, Ag 4d 7.85, I 5p 7.60,
Gd 4f 15.90, Au 6s 3.70.

The effective principal quantum number n* (1, 2, 3, 3.7, 4.0, 4.2) is available but not
displayed.

## How the trends are explained

- **Across a regular s/p run** n is constant and Z<sub>eff</sub> rises: each added proton is only partly
  cancelled by the added same-shell electron (+1 − 0.35 = +0.65 per element in the s and p
  blocks; +1 − 0.85 = +0.15 across the 3d series, where the electrons go into an inner shell).
  Outer electrons are pulled harder at about the same distance: radius falls, ionization
  energy, electron affinity and electronegativity rise.
- **Down a group** n grows by one shell each period while Z<sub>eff</sub> changes much less;
  the outer electron is farther out and screened by every inner shell, so radius grows and the
  other three properties fall.

These are broad trends rather than guarantees for every selected pair. Exceptional occupations
can reverse the Slater estimate, and the target itself can change: Pd uses 4d (n = 4), while Ag
uses the 5s/5p Slater group (n = 5). Runs containing d/f elements therefore show the endpoint
target groups and n values instead of asserting that n stays fixed or Z_eff always rises.
Slater Z_eff is an orbital-specific estimate, not a measured universal charge for an atom.

The sim deliberately does **not** plot a property predicted from Slater's Z<sub>eff</sub>
(r ∝ n*²/Z<sub>eff</sub>, IE ∝ (Z<sub>eff</sub>/n*)²): even scaled to fit, the IE estimate
rises about ×20 from Li to Ne where the data rise ×4. The graph overlays Z<sub>eff</sub> itself.

## Anomalies

`src/common/model/TrendAnomalies.ts`. A *pair* anomaly is a reversal between two elements; a
*range* covers a d series or the lanthanides, where properties change little and irregularly.
Anomalies beyond krypton appear only when the table extends that far.

| Property | Where | Key | Reason |
|---|---|---|---|
| IE | Be→B, Mg→Al, Zn→Ga | `pBelowS` | New electron enters a higher p orbital, partly shielded by the filled s pair |
| IE | N→O, P→S, As→Se | `pairing` | First paired p electron; repulsion in the shared orbital |
| IE | Al→Ga (down group 13) | `dContraction` | Ten poorly shielding 3d electrons raise Ga's Z<sub>eff</sub> |
| IE, radius, EA, EN | Sc–Zn | `dBlockFlat` | Electrons go into the inner 3d and shield 4s well (0.85) |
| Radius | F→Ne, Cl→Ar | `nobleGasRadius` | Noble-gas covalent radii are estimates |
| Radius | Al→Ga | `dContraction` | Ga no larger than Al |
| EA | Li→Be, Na→Mg | `unboundAnion` | Full s subshell; added electron would enter p |
| EA | C→N, Si→P, Ge→As | `halfFilledP` | Half-filled p; added electron must pair |
| EA | H→He, F→Ne, Cl→Ar, Br→Kr | `newShell` | Full shell; added electron would start a new shell |
| EA | F→Cl, O→S, N→P, C→Si, B→Al (down a group) | `fluorineCrowded` | The small n = 2 shell crowds an added electron |
| EN | Al→Ga, Si→Ge | `dContraction` | As for IE |
| IE | Cd→In, Hg→Tl | `pBelowS` | As for Zn→Ga |
| IE, radius, EA, EN | Y–Cd, Hf–Hg | `dBlockFlat` | Electrons go into the inner d and shield the outer s well |
| IE, radius, EA, EN | La–Lu | `lanthanideSeries` | Electrons go into the deep 4f; properties barely change, radius shrinks slowly |
| IE, EN | In→Tl, Sn→Pb (down groups 13, 14) | `lanthanideContraction` | Fourteen poorly shielding 4f electrons raise Z<sub>eff</sub> |
| Radius | Zr→Hf, Ru→Os, Rh→Ir, Pd→Pt, Ag→Au, Cd→Hg | `lanthanideContraction` | Period-6 d-block atoms no larger than period 5 |
| IE | Pb→Bi | `relativistic` | Relativistic 6p½ pair filled at Pb; Bi's third 6p electron is higher |
| Radius | Po→At | `estimatedRadius` | At's radius is an estimate |
| EA | K→Ca, Rb→Sr, Cs→Ba | `filledS` | Full s subshell; added electron must enter a higher subshell |
| EA | Sn→Sb | `halfFilledP` | As for Ge→As |
| EA | I→Xe, At→Rn | `newShell` | As for Br→Kr |
| EN | Pb→Bi, Bi→Po | `irregularEN` | Heavy p-block Pauling values are uncertain (Pb's 2.33 is for Pb(IV)) |

Other steps also reverse the trend: electron affinity down group 2, group 15 (P→As→Sb) and most
d-block groups; ionization energy and electronegativity down many d-block groups; and, across
periods, Hg→Tl (radius and electronegativity), I→Xe (electronegativity) and Lu→Hf (electron
affinity). They have no numbered note. `hasUnlistedReversal` finds them from the data, and the
explanation then says that a step goes against the trend, with a general reason for electron
affinity and for the d-block.

Elements without a value are never used as the end of a run: the explanation compares the first
and last elements that have one and names the others (e.g. Li → F, no value for Ne).

Radii within ±2 pm (e.g. As 119, Se 120, Br 120 pm) are treated as equal: that is within the
Cordero uncertainty.

## Simplifications and assumptions

- **Empirical Slater shielding constants.** Slater's 1930 grouping (`0.30` / `0.35` / `0.85` /
  `1.00`) gives a quick orbital-specific screening estimate rather than self-consistent
  Hartree–Fock or Clementi–Raimondi `Z_eff`, and the sim plots `Z_eff` directly rather than
  predicting radii or ionization energies from hydrogenic `n*` formulas.
- **Single-definition radii and electronegativities.** Atomic radii use Cordero single-bond
  covalent radii throughout (estimated for noble gases and `At`, low-spin for `Mn, Fe, Co`);
  electronegativity uses Pauling values (`He, Ne, Ar, Rn, Pm, Eu, Tb, Yb` undefined), and elements
  without a bound gas-phase anion plot at `0` with a hollow `< 0` marker.
- **Static ground-state atoms (`Z ≤ 86`).** Period 7 (`Z ≥ 87`), ionic radii and oxidation-state
  variations are outside scope.

## References

- J. C. Slater, "Atomic Shielding Constants," *Physical Review* **36**, 57–64 (1930).
- Beatriz Cordero et al., "Covalent radii revisited," *Dalton Transactions* 2832–2838 (2008).
- NIST Atomic Spectra Database — Ground Levels and Ionization Energies (`Z = 1–86`, retrieved
  2026-10-29), <https://physics.nist.gov/PhysRefData/ASD/ionEnergy.html>.
- T. Andersen, H. K. Haugen & H. Hotop, "Binding Energies in Atomic Negative Ions: III," *Journal
  of Physical and Chemical Reference Data* **28**, 1511–1533 (1999), and *CRC Handbook of Chemistry
  and Physics* (electron affinities and Pauling electronegativities).
