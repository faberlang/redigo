# Developing Redigo

## Purpose and working style

Redigo is a source-rewriting project written in Faber. The repository is
`redigo`; the user-facing command is `faber-rewrite`. Start with TypeScript and
leave room for additional source languages in this repo. Keep `main.fab` small.

The operator's current priority is getting useful conversions working. Prefer
small, reviewable iterations on the highest-value blockers. When a Faber feature
or compiler defect blocks one mapping, record the evidence, skip that mapping
explicitly, and continue with independent conversion work. Do not silently
change semantics to manufacture a successful conversion. State uncertainty
plainly; an unsupported conversion is not proof that Faber lacks the feature.

Follow applicable parent agent instructions. Keep work local until publishing
is requested. Do not create GitHub repositories, push changes or post issues
without authorization. Commits should be deliberate, path-limited and reported.
Preserve unrelated work. Never use recursive `rm`; use `trash` for directories.

## Faber first

Code and emitted source currently use the English locale. Load the Faber skill
from the sibling `../faber/skills/faber/SKILL.md` before editing `.fab`. Verify
syntax against the sibling's live `grammar/sources/source.fg`, locale pack and corpus,
then check it with the installed compiler. Do not assume that checkout and the
installed binary have the same features. Never use archived sources as proof of
current syntax. If the sibling checkout is unavailable, locate the installed
skill or report the missing source rather than inventing language rules.

Conversion logic belongs in Faber under `src/frontends/<language>/`. The
JavaScript adapter is limited to TypeScript compiler API access and transporting
syntax/type facts. Node/npm are legitimate dependencies here; the Faber compiler's
ban on Node tooling does not make them forbidden in Redigo. Keep these external
compiler dependencies outside `faber`.

## Ownership map

| Surface | Responsibility |
|---|---|
| `src/main.fab` | Entry point only |
| `src/cli.fab` | Argument validation and source-language dispatch |
| `src/frontends/typescript/adapter.fab` | Subprocess status, stdout/stderr and JSON parsing |
| `nodes.fab` in that directory | Node fields, flags, children and source-located refusals |
| `types.fab` | Source-to-Faber type mappings |
| `expressions.fab` | Expressions, calls and source-language truthiness |
| `statements.fab` | Blocks, loops, stores and statement control flow |
| `declarations.fab` | Functions, imports and top-level bindings |
| `emission.fab` | Faber literal and document text helpers |
| `rewrite.fab` | Strict/partial conversion of a document |
| `tree.fab` | Directory discovery, preflight and output layout |
| `adapters/typescript/bridge.cjs` | Compiler Program/checker and serialized facts |

Keep mutually recursive expression/condition functions together and
statement/block functions together. The current dependency graph is acyclic.
Only expose functions needed by another module with `@ public`. Do not recreate
a giant dispatcher in CLI or put TypeScript-specific policy in shared code.
Extract shared infrastructure when there is an actual second caller; a generic
IR or plugin framework is not a prerequisite for the next useful conversion.

The bridge JSON format is unversioned. Change producer and consumers together.
A stable, versioned contract is future work, not an existing guarantee.

## Development and validation

1. Inspect current source and `git status` before editing. Read README for the
   supported invocation and experimental limits.
2. Use `npm ci --ignore-scripts` to install the pinned compiler dependency.
3. Capture a small TypeScript reproducer for the construct being changed. Use
   resolved compiler types rather than regex parsing or guesses from spelling.
4. Implement in the owning frontend module. For a refactor, preserve output and
   refusal behavior unless a behavior change is explicitly intended.
5. Run `./scripta/check`. It executes current source, checks exact emitted Faber,
   lowers the executable fixture and checks its output.
6. When native execution or module boundaries change, run
   `faber build . --out-dir target`, then replace `target/faber-rewrite` with
   `target/redigo` and exercise the native command separately. The launcher
   prefers an existing native executable and does not detect staleness.
7. For foreign imports, check generated Faber with `--target ts`, then compile
   and run its emitted TypeScript in the correct dependency context. A Faber
   check, a TypeScript check and a behavior comparison are separate evidence.

Refactors should compare shell and rebuilt-native output, strict refusals,
partial output, bad CLI arguments and invocation from another directory.
Update an expected fixture only when the behavior change is understood. Do not
weaken checks, defaults or source type checking to turn a failure green.

Use focused checks for this small project; do not build or test the entire
Faber compiler to validate a Redigo-only change. Initial single-file measurements
on 2026-11-30 with Faber 1.27.0 were 0.588s for the smoke check and 0.184s for a
native build. These are historical baselines, not timings for the current module
layout. Measure before declaring the current loop slow. Prototype complexity
and literal-style warnings remain advisory; they are not suppressed.

## Conversion invariants

- Strict mode emits no source if a declaration is unsupported. Partial mode is
  explicit and identifies skipped top-level declarations. It does not guarantee
  dependency closure or a usable replacement module.
- Count complete checked functions/files separately from partial files and
  imports-only outputs. Report tested scope, tool versions and compiler overrides.
- External implementations can remain in TypeScript. Resolved TypeScript types
  inform boundary conversions, but full external contracts are not yet expressed
  and checked by Faber. Imports alone do not provide that guarantee.
- Preserve dependency paths and identify the required target. A TypeScript import
  does not make a program portable to the native backend.
- Do not turn reference equality into structural equality, numeric truthiness into
  Boolean truthiness, or JavaScript value-returning `&&`/`||` into Boolean results.
- Do not merge `null` and `undefined`, erase predicate contracts, remove overloads
  or broaden types just to emit something. Such mappings require an explicit
  design; until then, refuse them.
- Keep TypeScript diagnostics enabled. Distinguish environment/config failures,
  source diagnostics, adapter crashes, conversion refusals, generated Faber
  failures, emitted-target failures and runtime mismatches.

## Common failures encountered

| Failure | What to do |
|---|---|
| `list<string>.join` is unknown | Use `norma:text`'s `text.join(parts, separator)`; consult the live library before guessing methods. |
| One catch spans different failable error types | Nest handlers for process capture and JSON parsing. Faber reported `failable_call_handler_error_type_mismatch`. |
| `panic` used as a fallback expression | It is a statement; catch and panic in a body. Do not write `call() ⊥ panic ...`. |
| Local named `call` fails parsing | `call` is a keyword. Avoid importing JavaScript naming assumptions; `invocation` worked. |
| Float local with postfix increment fails | TypeScript `number` maps to f64 here; Faber `↑` requires an integer. Lower statement increments to a store adding 1.0, evaluating the place correctly. |
| `.toLowerCase()` / `.toUpperCase()` are unknown | Current English Faber methods are `.lowercase()` / `.uppercase()`. Unicode equivalence still needs qualification. |
| Imported number fails arithmetic checking | Target imports arrive as unknown; use TypeScript type facts for an explicit boundary conversion. Then check the emitted target too. |
| Refusal reports an empty line/column | Numeric JSON coordinates need numeric conversion before formatting, not a string cast with an empty default. |
| Adapter crashes on overloads | Overload signatures may have no body. Serialize that explicitly and refuse unsupported signatures; never dereference a missing node. |
| Adapter crashes asking for a SourceFile type | Query checker types only for appropriate expressions/declarations, not every AST node indiscriminately. |
| Nested module imports use `../` | 1.27.0 rejected parent traversal. Keep imports within the allowed package scheme; sibling-relative imports work in the current layout. |
| Shared-root `§src` import fails | The 1.27.0 experiment reported `package_import_unsupported_path`; `redigo:output` also needed an available provider. Do not assume these routes work because newer source describes them. |
| TypeScript probe stops before conversion | Install declarations and resolve monorepo config first. Missing Node types, deprecated node10 resolution, composite single-root checks and unresolved shared tsconfigs masked conversion failures in the first sweep. |

The bridge reads nearby tsconfig options but constructs a Program from one root
file and its imports, not the full project-reference build. Config-read and parse diagnostics stop conversion before source checking.
Project-reference builds are not yet supported; treat config handling as unfinished. Node 24's ability to run stripped TypeScript is also not a substitute
for TypeScript static checking.

## Known compiler findings and semantic boundaries

Observed with Faber 1.27.0 on 2026-11-30; reverify on upgrades. No upstream issue
numbers have been established here, and these notes do not imply issues were filed.

**TypeScript emission, confirmed failure:** the date-fns probe rewrote an imported
numeric constant with `millisecondsInSecond ↦ f64`. Emission produced
`parseFloat(millisecondsInSecond)`. Runtime comparisons passed, but TypeScript
rejected the number argument to parseFloat with TS2345. Record this as a downstream
emitter defect; do not edit generated target code and call the pipeline fixed.

**Native JIT sink access, confirmed refusal:** a minimal program importing
`norma:console` and writing `console.out ⇇ "hello"` was refused with
`ENGINE001`, `clif-jit declined: external definition call`. The line-level `print`
statement worked and is used by Redigo. This does not prove that all console or
all imported calls fail; process capture and JSON parsing were exercised.

**Rounding, semantic mismatch:** JavaScript Math.trunc/floor/ceil return floats,
including large values, NaN and infinities. Faber's corresponding methods return
bounded integers and may fail. Conversion currently refuses them. No default,
clamping or integer cast is a faithful blanket replacement. Math.round also
requires its own tie-rule mapping; Faber's nearest rounding uses ties-to-even.
This mismatch alone is not a compiler defect or a demand for a language change.

**Predicate and overload contracts, unresolved mapping:** type predicates,
assertion signatures and overloaded/curried interfaces are skipped. We have not
proved that Faber cannot express any equivalent; the converter does not yet have
a faithful representation. Separate a missing implementation from a missing
language feature before reporting a compiler issue.

## Scope and artifacts

The original library probe tested 35 selected files, not whole libraries. One
complete date-fns file passed Faber's TypeScript-target check; Remeda supplied one
partial private implementation. Imports/constants-only partial outputs are not
counted as function successes. The focused prototype recorded 12 behavior
comparisons; the checked-in smoke script is a smaller retained regression oracle,
not a rerun of the external-library experiment.

Keep downloaded repositories, node_modules, native artifacts and temporary
receipts out of Git. If upstream source fixtures are later added, pin revisions,
retain licenses and state exactly which files and cases are tested. Never put
machine-specific paths, secrets, or borrowed local dependency trees in source.
