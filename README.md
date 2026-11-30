# Redigo

Redigo rewrites source programs into ordinary, editable Faber. Its command is
`faber-rewrite`. The implementation is written in Faber; TypeScript is the first
source language. Other language frontends can live in this repository as they
are needed.

The aim is to bring existing code into a Faber project that can be maintained
and checked normally. External dependencies can remain in their original
language through Faber's target-native imports. Retaining TypeScript dependencies
currently ties that output to the TypeScript backend; it does not make those
dependencies executable through the native Faber backend.

This is an early prototype. A successful rewrite means source was emitted, not
that its behavior or every external type contract has been proved equivalent.

## Setup

Initial development used Faber 1.27.0, Node.js 24.22.1 and TypeScript 6.0.3.
TypeScript is pinned in `package-lock.json`. Newer Faber releases need validation;
these notes are observations, not compatibility guarantees.

```sh
npm ci --ignore-scripts
./bin/faber-rewrite ts tests/fixtures/features.ts > converted.fab
faber check --lower converted.fab
```

Add this checkout's `bin` directory to PATH to invoke `faber-rewrite` directly.
The launcher resolves its own checkout, including when invoked from another
working directory. Input paths remain relative to the caller's working directory.

For source execution from the repository root:

```sh
faber run . -- ts tests/fixtures/features.ts
```

`REDIGO_HOME` selects the checkout containing `adapters/` when invoking Faber or
a native executable directly. The launcher sets it automatically.

## Strict and partial rewriting

```sh
./bin/faber-rewrite ts input.ts > output.fab
./bin/faber-rewrite ts input.ts --partial > partial.fab
```

Strict mode stops at the first unsupported declaration without emitting source.
Partial mode emits `# SKIPPED` comments and continues at top-level declaration
boundaries. It does not repair dependencies on skipped declarations. Some partial
outputs contain only imports, constants or comments; those are not successful
program conversions.

The TypeScript adapter performs type checking before either mode. TypeScript
errors and tsconfig read or parse errors still stop partial mode. The adapter checks one root file and its imports, not a full project-reference build. Redigo does not automatically check or execute
the generated Faber; do that separately. Output is printed to stdout, with a
final newline. Errors go to stderr with a nonzero exit status.

Generated source uses the English Faber locale. Relative TypeScript import paths
are preserved, so put output where those paths resolve. Check output containing
TypeScript imports with `faber check --target ts output.fab` and validate the
emitted TypeScript with its compiler too.

## Directory conversion

```sh
./bin/faber-rewrite ts-tree path/to/typescript-src path/to/new-faber-src
./bin/faber-rewrite ts-tree path/to/typescript-src path/to/new-faber-src --partial
```

`ts-tree` recursively writes each `.ts` source as a `.fab` file at the same
relative path. The destination must not exist. It ignores `.d.ts` files,
non-TypeScript files, `.git`, and `node_modules`; it refuses symlinks and
`.tsx`, `.mts`, and `.cts` files. Empty directories are not reproduced. The
command does not create a Faber package manifest or copy external dependencies.

Relative imports that resolve to converted files are rewritten as Faber imports,
including named aliases and namespace imports. Faber 1.27 refuses import paths
that traverse to a parent directory, so such in-tree imports stop strict
conversion. Other imports remain TypeScript imports and require their original
dependencies and a suitable TypeScript output context.

Strict mode converts all files in memory before creating the destination; a
conversion refusal or TypeScript diagnostic therefore leaves no output tree.
An I/O failure while writing may leave an incomplete tree. Partial mode emits
skipped-declaration comments, but does not guarantee dependency closure or a
working project; TypeScript diagnostics still stop the run. In either mode,
run Faber and target checks separately on the generated files.

## Build and check

```sh
./scripta/check
faber build . --out-dir target
mv target/redigo target/faber-rewrite
```

The launcher prefers `target/faber-rewrite` when present; otherwise it uses
`faber shell src/main.fab`. Rebuild and replace the native executable after
source changes. Both routes still launch Node and TypeScript for analysis.

The smoke check always uses current Faber source, regardless of the installed
native executable. It checks the package, compares generated source with the
fixture, type-checks its emitted TypeScript, and lowers an executable fixture.
It compares the result with a retained oracle and the original TypeScript
running on Node. It does not prove general TypeScript compatibility or
exercise the native converter.

## Architecture

```text
src/
  main.fab                         entry point
  cli.fab                          arguments and source-language dispatch
  frontends/typescript/
    adapter.fab                    compiler subprocess and JSON transport
    nodes.fab                      adapter-node access and located refusals
    types.fab                      TypeScript-to-Faber type mapping
    expressions.fab                expressions, calls and truthiness
    statements.fab                 blocks and control flow
    declarations.fab               functions, imports and module bindings
    emission.fab                   Faber literal and document text helpers
    rewrite.fab                    strict/partial document orchestration
    tree.fab                       directory scan and output
adapters/typescript/bridge.cjs      TypeScript compiler API access
```

Translation decisions belong in Faber. The JavaScript adapter creates a
TypeScript `Program`, obtains its checker, and serializes syntax, symbol facts
and resolved types. It is not a second implementation of the rewriter. Its JSON
format is currently internal and unversioned. There is no general cross-language
IR yet; avoid assuming all of this frontend is reusable by another language.

`tests/fixtures/` holds authored inputs and smoke oracles. Generated Faber
output and the appended entry fragment use `.txt` because they are comparison
data rather than standalone source files. `scripta/check` owns the local check
flow and checks Faber formatting. See [AGENTS.md](AGENTS.md) for development guidance,
implementation pitfalls and compiler findings.

## Current reach and limitations

The exercised subset includes scalar arithmetic, primitive lists, simple
generics, arrow functions, defaults, comparisons, conditionals, and while and
for-of loops with block-scoped binders. Array examples cover length, simple
filter/some/every callbacks, and seeded two-argument arrow reductions. Numeric
truthiness and `Number.isNaN`/`Number.isFinite` currently cover local
identifiers; more complex expressions remain unsupported. Imports have partial
support with explicit primitive conversions at foreign boundaries. Module
constants currently require literal initializers.

JavaScript string length and ordering are refused because their UTF-16
semantics differ from Faber.

Function-scoped `var` declarations, overloads, constrained/contextual generics,
aliases and richer structural types,
type predicates, optional parameters without defaults, nullable unions,
destructuring, Date/host objects, and many JavaScript operations remain
unsupported. Unknown/any maps to Faber `value`; that does not give it JavaScript's
dynamic behavior. Existing numeric and string mappings still need edge-case
qualification.

The initial 35-file utility-library probe progressed from no complete
conversions to one complete source file accepted by Faber's TypeScript-target
checker: date-fns `secondsToMilliseconds`. Remeda's private `addImplementation`
also converted in partial mode. Eight focused TypeScript/Faber behavior
comparisons and four date-fns runtime comparisons passed. Those are small sample
results, not whole-library support claims; the earlier downloaded libraries and
probe receipts are not part of this checkout.

Known Faber boundaries observed with 1.27.0:

- The TypeScript emitter generated `parseFloat(importedNumber)`. It ran in the
  date-fns probe but failed TypeScript checking with TS2345.
- A `console.out` sink write was refused by the native JIT as an external
  definition call. The output statement `print` worked.
- Float rounding methods return bounded integers and can fail. Directly mapping
  JavaScript's float-returning `Math.trunc/floor/ceil` changes behavior; these are
  explicitly skipped. This is a semantic mismatch, not by itself a compiler bug.

## Adapter overrides

`TYPESCRIPT_PATH` overrides the local TypeScript module. `TS_IGNORE_DEPRECATIONS`
sets that compiler option. `TS_PROBE_OPTIONS` is a JSON compiler-option override
used during experiments. These are diagnostic tools, not supported project
configuration APIs. They can change checking behavior; record their exact values
when reporting results. No such overrides are set by default, and Redigo does
not suppress semantic diagnostics itself.
