// Transport only: TypeScript owns parsing, resolution and type checking.
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript');
const path = require('node:path');
const file = path.resolve(process.argv[2]);
const projectRoot = process.argv[3] ? path.resolve(process.argv[3]) : null;
const config = ts.findConfigFile(path.dirname(file), ts.sys.fileExists);
const formatHost = {getCanonicalFileName:x=>x,getCurrentDirectory:ts.sys.getCurrentDirectory,getNewLine:()=> '\n'};
function failDiagnostics(diagnostics) {
 if(diagnostics.length) { console.error(ts.formatDiagnosticsWithColorAndContext(diagnostics, formatHost)); process.exit(1); }
}
let options = {strict:true, target:ts.ScriptTarget.ESNext};
if(config) {
 const read = ts.readConfigFile(config, ts.sys.readFile);
 if(read.error) failDiagnostics([read.error]);
 const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, path.dirname(config), undefined, config);
 failDiagnostics(parsed.errors);
 options = parsed.options;
}
if(process.env.TS_IGNORE_DEPRECATIONS) options.ignoreDeprecations=process.env.TS_IGNORE_DEPRECATIONS;
Object.assign(options, JSON.parse(process.env.TS_PROBE_OPTIONS || "{}"));
const program = ts.createProgram([file], {...options,noEmit:true});
const diagnostics = ts.getPreEmitDiagnostics(program);
failDiagnostics(diagnostics);
const source = program.getSourceFile(file), checker = program.getTypeChecker();

function type(n){ if(!ts.isExpression(n)&&!ts.isParameter(n)&&!ts.isVariableDeclaration(n))return ""; return checker.typeToString(checker.getBaseTypeOfLiteralType(checker.getTypeAtLocation(n))); }
function importInfo(declaration) {
 if (!projectRoot || !ts.isImportDeclaration(declaration)) return null;
 const specifier = declaration.moduleSpecifier.text;
 if (!specifier.startsWith('./') && !specifier.startsWith('../')) return null;
 const resolved = ts.resolveModuleName(specifier, file, program.getCompilerOptions(), ts.sys).resolvedModule?.resolvedFileName;
 if (!resolved || !resolved.endsWith('.ts') || resolved.endsWith('.d.ts')) return null;
 const absolute = path.resolve(resolved);
 const relative = path.relative(projectRoot, absolute);
 if (relative.startsWith('..' + path.sep) || relative === '..' || path.isAbsolute(relative) || relative.split(path.sep).includes('node_modules')) return null;
 let target = path.relative(path.dirname(file), absolute).split(path.sep).join('/').slice(0, -3);
 if (!target.startsWith('.')) target = './' + target;
 return { target, unsupported: target === '..' || target.startsWith('../') };
}
function foreign(n){
 if(ts.isPropertyAccessExpression(n))return foreign(n.expression);
 const sym=checker.getSymbolAtLocation(n);
 return !!sym?.declarations?.some(d=>{
  if(!ts.isImportSpecifier(d)&&!ts.isNamespaceImport(d)&&!ts.isImportClause(d))return false;
  let parent=d;
  while(parent && !ts.isImportDeclaration(parent)) parent=parent.parent;
  return !parent || !importInfo(parent);
 });
}
function node(n) {
 if(!n)return null;
 const pos=source.getLineAndCharacterOfPosition(n.getStart(source));
 const out={kind:ts.SyntaxKind[n.kind],text:n.getText(source),line:pos.line+1,column:pos.character+1,type:type(n)};
 if(n.name)out.name=n.name.getText(source);
 if(ts.isIdentifier(n)) {
  out.foreign=foreign(n);
  const symbol=checker.getSymbolAtLocation(n);
  out.globalBuiltin=!!symbol?.declarations?.length && symbol.declarations.every(d=>program.isSourceFileDefaultLibrary(d.getSourceFile()));
  out.localBinding=!!symbol?.declarations?.length && symbol.declarations.every(d=>d.getSourceFile()===source && (ts.isParameter(d)||ts.isVariableDeclaration(d)));
 }
 if(ts.isCallExpression(n))out.foreign=foreign(n.expression);
 out.public=!!n.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword);
 if(n.asteriskToken||n.modifiers?.some(m=>![ts.SyntaxKind.ExportKeyword].includes(m.kind)))out.unsupported=true;
 if(ts.isFunctionDeclaration(n)||ts.isArrowFunction(n)||ts.isFunctionExpression(n)) {
  out.kind=ts.isFunctionDeclaration(n)?'FunctionDeclaration':'ArrowFunction';out.params=n.parameters.map(node);out.body=node(n.body);
  out.result=checker.typeToString(checker.getReturnTypeOfSignature(checker.getSignatureFromDeclaration(n)));
  out.generics=(n.typeParameters||[]).map(t=>({name:t.name.text,constraint:t.constraint?.getText(source)||'',default:t.default?.getText(source)||''}));
  out.overload=ts.isFunctionDeclaration(n)&&!n.body;
  if(n.type&&ts.isTypePredicateNode(n.type))out.predicate=true;
 } else if(ts.isParameter(n)||ts.isVariableDeclaration(n)) {
  if(n.initializer)out.init=node(n.initializer);
  out.optional=!!n.questionToken;out.rest=!!n.dotDotDotToken;
  if(!ts.isIdentifier(n.name))out.unsupported=true;
 } else if(ts.isBlock(n)||ts.isSourceFile(n))out.items=n.statements.map(node);
 else if(ts.isReturnStatement(n))out.expr=node(n.expression);
 else if(ts.isVariableStatement(n)){out.kind='VariableStatement';out.mutable=!(n.declarationList.flags&ts.NodeFlags.Const);out.unsupported ||= !(n.declarationList.flags&ts.NodeFlags.BlockScoped);out.items=n.declarationList.declarations.map(node);}
 else if(ts.isBinaryExpression(n)){out.left=node(n.left);out.right=node(n.right);out.op=n.operatorToken.getText(source);}
 else if(ts.isCallExpression(n)){out.callee=node(n.expression);out.args=n.arguments.map(node);out.optional=ts.isOptionalChain(n);}
 else if(ts.isParenthesizedExpression(n))out.expr=node(n.expression);
 else if(ts.isPrefixUnaryExpression(n)||ts.isPostfixUnaryExpression(n)){out.expr=node(n.operand);out.op=ts.tokenToString(n.operator);}
 else if(ts.isTypeOfExpression(n))out.expr=node(n.expression);
 else if(ts.isIfStatement(n)){out.test=node(n.expression);out.then=node(n.thenStatement);out.else=node(n.elseStatement);}
 else if(ts.isForOfStatement(n)){
  out.expr=node(n.expression);out.body=node(n.statement);
  const decls=ts.isVariableDeclarationList(n.initializer)?n.initializer:undefined;
  const binder=decls?.declarations.length===1?decls.declarations[0]:undefined;
  out.binder=binder&&ts.isIdentifier(binder.name)?binder.name.text:'';
  out.mutable=!!(decls?.flags & ts.NodeFlags.Let);
  out.unsupported=!!n.awaitModifier||!out.binder||!(decls.flags & ts.NodeFlags.BlockScoped);
 }
 else if(ts.isWhileStatement(n)){out.test=node(n.expression);out.body=node(n.statement);}
 else if(ts.isExpressionStatement(n))out.expr=node(n.expression);
 else if(ts.isConditionalExpression(n)){out.test=node(n.condition);out.then=node(n.whenTrue);out.else=node(n.whenFalse);}
 else if(ts.isPropertyAccessExpression(n)){out.expr=node(n.expression);out.name=n.name.text;out.optional=ts.isOptionalChain(n);}
 else if(ts.isElementAccessExpression(n)){out.expr=node(n.expression);out.index=node(n.argumentExpression);out.optional=ts.isOptionalChain(n);}
 else if(ts.isStringLiteral(n)){out.kind='StringLiteral';out.literal=n.text;out.quoted=JSON.stringify(n.text);}
 else if(ts.isNumericLiteral(n)){out.kind='NumericLiteral';out.literal=n.text;}
 else if(ts.isImportDeclaration(n)){
  out.path=n.moduleSpecifier.text;out.bindings=[];out.typeOnly=!!n.importClause?.isTypeOnly;
  const internal=importInfo(n);if(internal){out.internal=true;out.internalPath=internal.target;out.internalUnsupported=internal.unsupported;}
  if(n.importClause?.name)out.unsupported=true;
  const bindings=n.importClause?.namedBindings;
  if(bindings&&ts.isNamedImports(bindings))out.bindings=bindings.elements.map(b=>({name:b.name.text,original:(b.propertyName||b.name).text,typeOnly:!!b.isTypeOnly}));
  if(bindings&&ts.isNamespaceImport(bindings))out.namespace=bindings.name.text;
  if(!n.importClause)out.unsupported=true;
 } else if(ts.isArrayLiteralExpression(n))out.items=n.elements.map(node);
 return out;
}
console.log(JSON.stringify(node(source)));
