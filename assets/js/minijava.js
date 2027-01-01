/* ==========================================================================
   Steel Surge Code Lab — MiniJava
   A small interpreter for the part of Java that FTC programmers use every day:
   variables (int, long, double, boolean, String, arrays), math with real Java
   integer rules, if / while / for / do, methods, casts, String.format, Math and
   Range, plus what bigger robot programs use: your own classes (constructors,
   extends, interfaces), enums with values, lists and maps, lambdas, try/catch. Programs run as generators so sleep() and
   loops can animate a simulated robot without freezing the page.

   Error messages are written for beginners and always carry a line number.
   Works in the browser (window.MiniJava) and in Node (require) for tests.
   ========================================================================== */
(function (root) {
  "use strict";

  class CodeError extends Error {
    constructor(msg, line, col, kind = "error") { super(msg); this.line = line; this.col = col; this.kind = kind; }
  }

  /* ------------------------------------------------------------------ Lexer */
  const KEYWORDS = new Set(("abstract boolean break byte case catch char class continue default do double else enum extends final finally float for if " +
    "implements import instanceof int interface long new null package private protected public return short static super switch synchronized this throw throws " +
    "true false try void volatile while var").split(" "));
  const PRIMS = new Set(["int", "double", "float", "long", "short", "byte", "boolean", "char", "String", "void", "var"]);
  const OPS = [">>>=", "<<=", ">>=", ">>>", "==", "!=", "<=", ">=", "&&", "||", "++", "--", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "->", "::", "<<", ">>"];
  const ESC = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", 0: "\0", '"': '"', "'": "'", "\\": "\\" };

  function lex(src) {
    const toks = []; let i = 0, line = 1, col = 1;
    const push = (type, value, l, c, len) => toks.push({ type, value, line: l, col: c, len });
    while (i < src.length) {
      const ch = src[i];
      if (ch === "\n") { i++; line++; col = 1; continue; }
      if (ch === " " || ch === "\t" || ch === "\r" || ch === "\f") { i++; col++; continue; }
      if (ch === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") { i++; col++; } continue; }
      if (ch === "/" && src[i + 1] === "*") {
        const l = line, c = col; i += 2; col += 2;
        while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) { if (src[i] === "\n") { line++; col = 1; } else col++; i++; }
        if (i >= src.length) throw new CodeError("This comment starts with /* but never ends. Add */ where the comment should stop.", l, c);
        i += 2; col += 2; continue;
      }
      const l = line, c = col;
      if (/[A-Za-z_$]/.test(ch)) {
        let j = i; while (j < src.length && /[\w$]/.test(src[j])) j++;
        const w = src.slice(i, j); push(KEYWORDS.has(w) ? "kw" : "id", w, l, c, j - i); col += j - i; i = j; continue;
      }
      if (/[0-9]/.test(ch) || (ch === "." && /[0-9]/.test(src[i + 1] || ""))) {
        let j = i, isD = false;
        if (ch === "0" && /[xX]/.test(src[i + 1] || "")) { j += 2; while (/[0-9a-fA-F_]/.test(src[j] || "")) j++; }
        else if (ch === "0" && /[bB]/.test(src[i + 1] || "")) { j += 2; while (/[01_]/.test(src[j] || "")) j++; }
        else {
          while (/[0-9_]/.test(src[j] || "")) j++;
          if (src[j] === "." && /[0-9]/.test(src[j + 1] || "")) { isD = true; j++; while (/[0-9_]/.test(src[j] || "")) j++; }
          else if (src[j] === "." && !/[A-Za-z_]/.test(src[j + 1] || "")) { isD = true; j++; }
          if (/[eE]/.test(src[j] || "")) { let k = j + 1; if (/[+-]/.test(src[k] || "")) k++; if (/[0-9]/.test(src[k] || "")) { isD = true; j = k; while (/[0-9]/.test(src[j] || "")) j++; } }
        }
        let suffix = ""; if (/[dDfFlL]/.test(src[j] || "")) { suffix = src[j].toLowerCase(); j++; }
        const text = src.slice(i, suffix ? j - 1 : j).replace(/_/g, "");
        let v = Number(text); if (!suffix && /^0x/i.test(text) && v > 2147483647 && v <= 0xffffffff) v |= 0; // 0xFFFFFFFF is -1 in Java
        if (Number.isNaN(v)) throw new CodeError(`Java can't read the number ${text}. Names can't start with a digit, and numbers need at least one digit after 0x or 0b.`, l, c);
        const t = suffix === "d" || suffix === "f" || isD ? "double" : suffix === "l" ? "long" : "int";
        if (t === "int" && Math.abs(v) > 2147483648) throw new CodeError(`${text} is too big for an int. Add L for a long (${text}L) or use a double.`, l, c);
        push("num", { v, t }, l, c, j - i); col += j - i; i = j; continue;
      }
      if (ch === '"') {
        let j = i + 1, s = "";
        while (j < src.length && src[j] !== '"') {
          if (src[j] === "\n") throw new CodeError('This text is missing its closing quote ". Text (a String) has to start and end on the same line.', l, c);
          const uni = src[j] === "\\" && /^\\u+([0-9a-fA-F]{4})/.exec(src.slice(j, j + 12)); if (uni) { s += String.fromCharCode(parseInt(uni[1], 16)); j += uni[0].length; } else if (src[j] === "\\") { s += ESC[src[j + 1]] ?? src[j + 1]; j += 2; } else s += src[j++];
        }
        if (j >= src.length) throw new CodeError('This text is missing its closing quote ".', l, c);
        push("str", s, l, c, j + 1 - i); col += j + 1 - i; i = j + 1; continue;
      }
      if (ch === "'") {
        let j = i + 1, s = src[j];
        const uni = /^\\u+([0-9a-fA-F]{4})/.exec(src.slice(j, j + 12)); if (uni) { s = String.fromCharCode(parseInt(uni[1], 16)); j += uni[0].length - 1; } else if (s === "\\") { s = ESC[src[j + 1]] ?? src[j + 1]; j++; }
        if (src[j + 1] !== "'") throw new CodeError("Single quotes hold exactly one character, like 'a'. For text, use double quotes: \"hello\".", l, c);
        push("char", s, l, c, j + 2 - i); col += j + 2 - i; i = j + 2; continue;
      }
      const op = OPS.find((o) => src.startsWith(o, i)) || ch;
      if (!"+-*/%=<>!&|^~?:;,.(){}[]@".includes(op[0])) throw new CodeError(`Java doesn't understand the character "${ch}" here.`, l, c);
      push("op", op, l, c, op.length); i += op.length; col += op.length;
    }
    push("eof", null, line, col, 0);
    return toks;
  }

  /* ------------------------------------------------------------------ Parser */
  const tokText = (t) => (t.type === "eof" ? "the end of the code" : t.type === "str" ? `"${t.value}"` : t.type === "num" ? String(t.value.v) : t.type === "char" ? `'${t.value}'` : `"${t.value}"`);
  const BOX = { int: "Integer", double: "Double", boolean: "Boolean", long: "Long", char: "Character", float: "Float" };
  const sameParams = (a, b) => a.params.length === b.params.length && a.params.every((p, i) => p.type === b.params[i].type);
  const MODIFIERS = new Set(["public", "private", "protected", "static", "final", "abstract", "synchronized", "volatile"]);

  class Parser {
    constructor(toks) { this.t = toks; this.i = 0; }
    peek(o = 0) { return this.t[Math.min(this.i + o, this.t.length - 1)]; }
    prev() { return this.t[this.i - 1] || this.t[0]; }
    next() { return this.t[this.i++]; }
    is(type, v, o = 0) { const k = this.peek(o); return k.type === type && (v === undefined || k.value === v); }
    isOp(v, o = 0) { return this.is("op", v, o); }
    isKw(v, o = 0) { return this.is("kw", v, o); }
    eatOp(v) { return this.isOp(v) ? this.next() : null; }
    eatKw(v) { return this.isKw(v) ? this.next() : null; }
    fail(msg, tok = this.peek()) { throw new CodeError(msg, tok.line, tok.col); }
    expectOp(v, what) {
      if (this.isOp(v)) return this.next();
      const k = this.peek(), p = this.prev();
      if (v === ";" && k.line > p.line) throw new CodeError("Missing ; at the end of this line. In Java, every statement ends with a semicolon.", p.line, p.col + (p.len || 1));
      if (v === ";" && k.type === "op" && (k.value === "}" || k.value === ")")) throw new CodeError("Missing ; at the end of this statement.", p.line, p.col + (p.len || 1));
      if (v === ";") this.fail(`Expected ; before ${tokText(k)}. Is something missing, or is there an extra word?`);
      if (v === ")" ) this.fail(`Expected ) ${what || ""} but found ${tokText(k)}. Check that every ( has a matching ).`.replace("  ", " "));
      if (v === "}" ) this.fail(`Expected } but found ${tokText(k)}. Check that every { has a matching }.`);
      this.fail(`Expected ${v}${what ? " " + what : ""} but found ${tokText(k)}.`);
    }
    expectId(what) {
      if (this.is("id")) return this.next();
      const k = this.peek();
      if (k.type === "kw") this.fail(`"${k.value}" is a reserved Java word, so it can't be used as ${what || "a name"}.`);
      this.fail(`Expected ${what || "a name"} but found ${tokText(k)}.`);
    }
    node(k, tok, extra) { return Object.assign({ k, line: tok.line, col: tok.col }, extra); }

    /* ---- program ---- */
    program() {
      const prog = this.root = { fields: [], enums: [], classes: [], ctors: [], methods: new Map(), className: null, superName: null, annotations: [] }, tops = [];
      while (!this.is("eof")) {
        if (this.eatKw("package") || this.eatKw("import")) { while (!this.isOp(";") && !this.is("eof")) this.next(); this.expectOp(";"); continue; }
        const ann = this.annotations(); const mods = this.modifiers();
        if (this.isKw("class") || this.isKw("interface")) { tops.push(this.classDecl(mods, ann)); continue; }
        this.member(prog, mods);
      }
      if (!tops.length) return prog;
      // The OpMode is the program; any other classes in the file are helpers.
      const by = (n) => [...tops, ...prog.classes].find((c) => c.className === n), isOp = (c, k = 0) => !!c?.superName && k < 9 && (/(^|\.)(Linear)?OpMode$/.test(c.superName) || isOp(by(c.superName), k + 1));
      if (prog.methods.size && !tops.some((c) => isOp(c))) { prog.classes.push(...tops); return prog; } // a drill: loose methods, with helper classes beside them
      const main = tops.find((c) => isOp(c) && !c.isAbstract) || tops.find((c) => c.isPublic) || tops[0];
      const chain = []; for (let c = main; c && chain.length < 9; c = by(c.superName)) chain.unshift(c); // a shared base class is folded into the OpMode
      prog.classes = [...prog.classes, ...tops].filter((c) => !chain.includes(c));
      for (const c of chain) {
        prog.fields.push(...c.fields); if (c !== main) continue;
        prog.ctors = c.ctors;
      }
      for (const c of [...chain].reverse()) for (const [n, l] of c.methods) { const have = prog.methods.get(n) || []; for (const m of l) if (m.body && !have.some((x) => sameParams(x, m))) have.push(m); if (have.length) prog.methods.set(n, have); }
      prog.className = main.className; prog.superName = chain[0].superName; prog.annotations = main.annotations; prog.supers = chain.map((c) => c.className);
      return prog;
    }
    /** A class or interface. Classes inside other classes all go in one list (root.classes). */
    classDecl(mods, ann = []) {
      const k = this.next(), name = this.expectId(`a name for the ${k.value}`), c = this.newDecl(name.value, k.line);
      c.isInterface = k.value === "interface"; c.isAbstract = c.isInterface || mods.has("abstract"); c.isPublic = mods.has("public"); c.annotations = ann;
      if (this.isOp("<")) this.fail("Making your own generic class, like Box<T>, isn't supported in the Code Lab. Use a real type instead of T.");
      if (this.eatKw("extends")) { const n = this.type(); if (c.isInterface) { c.interfaces.push(n); while (this.eatOp(",")) c.interfaces.push(this.type()); } else c.superName = n; }
      if (this.eatKw("implements")) { do c.interfaces.push(this.type()); while (this.eatOp(",")); }
      this.classBody(c); return c;
    }
    newDecl(className, line) { return { className, line, superName: null, interfaces: [], fields: [], methods: new Map(), ctors: [], isAbstract: false, isInterface: false, isPublic: false, annotations: [] }; }
    classBody(c) {
      this.expectOp("{", "to start the class");
      while (!this.isOp("}")) { if (this.is("eof")) this.fail("The class is missing its closing }. Check that every { has a matching }."); if (!this.eatOp(";")) this.member(c); }
      this.next();
    }
    annotations() {
      const out = [];
      while (this.isOp("@")) {
        const at = this.next(); const name = this.qualifiedName(); const ann = { name, args: {}, line: at.line };
        if (this.eatOp("(")) {
          let depth = 1, key = "value";
          while (depth > 0) {
            const k = this.next();
            if (k.type === "eof") this.fail(`The @${name} annotation is missing its closing ).`, at);
            if (k.type === "op" && k.value === "(") depth++;
            else if (k.type === "op" && k.value === ")") depth--;
            else if (k.type === "id" && this.isOp("=") && depth === 1) key = k.value;
            else if (k.type === "str" && depth === 1) ann.args[key] = k.value;
          }
        }
        out.push(ann);
      }
      return out;
    }
    modifiers() { const m = new Set(); while (this.is("kw") && MODIFIERS.has(this.peek().value)) m.add(this.next().value); return m; }
    qualifiedName() { let n = this.expectId("a name").value; while (this.isOp(".") && this.is("id", undefined, 1)) { this.next(); n += "." + this.next().value; } return n; }
    member(prog, preMods) {
      this.annotations(); const mods = preMods && preMods.size ? preMods : this.modifiers(); this.annotations();
      if (this.isKw("enum")) { this.enumDecl(this.root); return; }
      if (this.isKw("class") || this.isKw("interface")) {
        const c = this.classDecl(mods); if (this.root.classes.some((x) => x.className === c.className)) this.fail(`There are two classes called ${c.className}.`, { line: c.line });
        this.root.classes.push(c); return;
      }
      if (this.isOp("{")) { const b = this.block(); prog.fields.push({ k: "initblock", body: b, line: b.line, isStatic: mods.has("static") }); return; }
      if (prog.isInterface) this.eatKw("default");
      if (this.isOp("<")) this.fail("Making your own generic method, like <T>, isn't supported in the Code Lab. Use a real type instead of T.");
      const start = this.peek();
      if (!this.isTypeStart()) this.fail(`Expected a method or a variable here, but found ${tokText(start)}.`);
      const type = this.type();
      if (this.isOp("(")) {
        if (type !== prog.className) this.fail(`A method needs a type before its name, like void ${type}( ). If this is a constructor, its name must match the class${prog.className ? `: ${prog.className}` : ""}.`, start);
        const m = this.methodRest("void", start, mods); if (prog.ctors.some((x) => sameParams(x, m))) this.fail(`There are two ${type} constructors with the same values in the ( ).`, start);
        m.name = type; prog.ctors.push(m); return;
      }
      const nameTok = this.expectId("a name");
      if (this.isOp("(")) {
        const m = this.methodRest(type, nameTok, mods, prog.isInterface || mods.has("abstract"));
        const list = prog.methods.get(m.name) || []; if (list.some((x) => sameParams(x, m))) this.fail(`There are two methods called ${m.name} with ${m.params.length} parameter${m.params.length === 1 ? "" : "s"}. Give one a different name.`, nameTok);
        list.push(m); prog.methods.set(m.name, list); return;
      }
      for (const d of this.declaratorsAfterName(type, nameTok)) prog.fields.push(Object.assign(d, { isStatic: mods.has("static"), isFinal: mods.has("final") }));
      this.expectOp(";");
    }
    /** enum State { DRIVE, TURN, DONE } */
    enumDecl(prog) {
      const k = this.next(), name = this.expectId("a name for the enum"), values = [], args = [], decl = this.newDecl(name.value, k.line); let rich = false;
      if (this.eatKw("implements")) { rich = true; do decl.interfaces.push(this.type()); while (this.eatOp(",")); }
      if (prog.enums.some((x) => x.name === name.value)) this.fail(`There are two enums called ${name.value}.`, name);
      this.expectOp("{", "to start the list of values");
      while (!this.isOp("}") && !this.isOp(";")) {
        const v = this.expectId("a value name, like DRIVE");
        if (values.includes(v.value)) this.fail(`${v.value} is in ${name.value} twice.`, v);
        if (this.isOp("(")) { rich = true; args.push(this.args()); } else args.push([]);
        if (this.isOp("{")) this.fail(`${v.value} has its own { } body, which the Code Lab doesn't support. Give the enum one method that everyone shares.`);
        values.push(v.value); if (!this.eatOp(",")) break;
      }
      if (this.eatOp(";")) while (!this.isOp("}")) { if (this.is("eof")) this.fail("The enum is missing its closing }."); rich = true; if (!this.eatOp(";")) this.member(decl); }
      if (!this.isOp("}")) this.fail("Put a comma between the enum's values, and close the list with }. Before any methods or variables, end the list with a ;");
      this.next(); this.eatOp(";");
      prog.enums.push({ name: name.value, values, line: k.line, args, decl: rich ? decl : null });
    }
    methodRest(type, nameTok, mods, noBody = false) {
      this.expectOp("(");
      const params = []; let many = false;
      if (!this.isOp(")")) {
        do {
          this.annotations(); this.eatKw("final"); let pt = this.type(); if (many) this.fail("A parameter with ... has to be the last one.");
          if (this.isOp(".") && this.isOp(".", 1) && this.isOp(".", 2)) { this.next(); this.next(); this.next(); pt += "[]"; many = true; }
          const pn = this.expectId("a parameter name"); while (this.isOp("[") && this.isOp("]", 1)) { this.next(); this.next(); pt += "[]"; }
          params.push({ type: pt, name: pn.value });
        } while (this.eatOp(","));
      }
      this.expectOp(")", "to finish the parameter list");
      if (this.eatKw("throws")) { this.qualifiedName(); while (this.eatOp(",")) this.qualifiedName(); }
      const info = { name: nameTok.value, ret: type, params, many, body: null, line: nameTok.line, isStatic: mods.has("static") };
      if (noBody && this.eatOp(";")) return info;
      if (!this.isOp("{")) this.fail(`The method ${nameTok.value} needs a body in { }.`);
      info.body = this.block(); return info;
    }

    /* ---- types ---- */
    isTypeStart() { const k = this.peek(); return (k.type === "kw" && PRIMS.has(k.value)) || k.type === "id"; }
    type() {
      const k = this.peek(); let name;
      if (k.type === "kw" && PRIMS.has(k.value)) name = this.next().value;
      else if (k.type === "id") name = this.qualifiedName();
      else this.fail(`Expected a type (like int, double, or DcMotor) but found ${tokText(k)}.`);
      if (this.isOp("<") && k.type === "id") name += this.generics();
      while (this.isOp("[") && this.isOp("]", 1)) { this.next(); this.next(); name += "[]"; }
      return name;
    }
    /** The <Double> in List<Double>, as text. */
    generics() {
      this.expectOp("<"); const l = [];
      if (!this.isOp(">")) do {
        const k = this.peek();
        if (this.eatOp("?")) { if (this.eatKw("extends") || this.eatKw("super")) l.push(this.type()); else l.push("Object"); continue; }
        const t = this.type(); if (k.type === "kw" && k.value !== "String" && !t.endsWith("[]")) this.fail(`Java lists can't hold ${t} directly. Write ${BOX[t] || "a class name"} with a capital letter instead, like List<${BOX[t] || "Integer"}>.`, k);
        l.push(t);
      } while (this.eatOp(","));
      const c = this.peek(); if (c.type === "op" && (c.value === ">>" || c.value === ">>>")) this.t.splice(this.i, 1, ...[...c.value].map((value, j) => ({ ...c, value, col: c.col + j, len: 1 }))); // the end of Map<String, List<Double>>
      this.expectOp(">", "to close the < >"); return `<${l.join(",")}>`;
    }
    /** Looks ahead (without consuming) for "Type name" so we can tell declarations from expressions. */
    isDeclStart() {
      const save = this.i;
      try {
        if (this.isKw("final")) return true;
        const k = this.peek();
        if (k.type === "kw" && PRIMS.has(k.value)) return true;
        if (k.type !== "id") return false;
        this.next(); while (this.isOp(".") && this.is("id", undefined, 1)) { this.next(); this.next(); }
        if (this.isOp("<")) return true;
        while (this.isOp("[") && this.isOp("]", 1)) { this.next(); this.next(); }
        return this.is("id") && (this.isOp("=", 1) || this.isOp(";", 1) || this.isOp(",", 1) || this.isOp(":", 1) || this.isOp("[", 1));
      } finally { this.i = save; }
    }
    declaratorsAfterName(type, nameTok) {
      const out = [];
      let name = nameTok;
      for (;;) {
        let t = type;
        while (this.isOp("[") && this.isOp("]", 1)) { this.next(); this.next(); t += "[]"; }
        let init = null;
        if (this.eatOp("=")) init = this.isOp("{") ? this.arrayLiteral() : this.expr();
        out.push(this.node("decl", name, { type: t, name: name.value, init }));
        if (!this.eatOp(",")) break;
        name = this.expectId("a variable name");
      }
      return out;
    }
    arrayLiteral() {
      const open = this.expectOp("{"); const items = [];
      if (!this.isOp("}")) { do { if (this.isOp("}")) break; items.push(this.isOp("{") ? this.arrayLiteral() : this.expr()); } while (this.eatOp(",")); }
      this.expectOp("}");
      return this.node("arrlit", open, { items });
    }

    /* ---- statements ---- */
    block() {
      const open = this.expectOp("{"); const body = [];
      while (!this.isOp("}")) {
        if (this.is("eof")) throw new CodeError("A { on this line is never closed. Add a matching } at the end of the block.", open.line, open.col);
        body.push(this.statement());
      }
      this.next();
      return this.node("block", open, { body });
    }
    statement() {
      const k = this.peek();
      if (this.isOp("{")) return this.block();
      if (this.isOp(";")) { this.next(); return this.node("empty", k); }
      if (this.isOp("@")) { this.annotations(); return this.statement(); }
      if (k.type === "kw") {
        switch (k.value) {
          case "if": { this.next(); this.expectOp("(", "after if"); const c = this.expr(); this.expectOp(")", "to close the if condition"); const a = this.statement(); const b = this.eatKw("else") ? this.statement() : null; return this.node("if", k, { c, a, b }); }
          case "while": { this.next(); this.expectOp("(", "after while"); const c = this.expr(); this.expectOp(")", "to close the while condition"); if (this.isOp(";")) this.warnEmptyLoop = k.line; return this.node("while", k, { c, body: this.statement() }); }
          case "do": { this.next(); const body = this.statement(); if (!this.eatKw("while")) this.fail("A do { } loop needs while (condition); after it."); this.expectOp("("); const c = this.expr(); this.expectOp(")"); this.expectOp(";"); return this.node("dowhile", k, { c, body }); }
          case "for": return this.forStatement();
          case "return": { this.next(); const e = this.isOp(";") ? null : this.expr(); this.expectOp(";"); return this.node("return", k, { e }); }
          case "break": case "continue": { this.next(); const to = this.is("id") ? this.next().value : null; this.expectOp(";"); return this.node(k.value, k, { to }); }
          case "switch": return this.switchStatement();
          case "synchronized": this.fail("The Code Lab runs one thing at a time, so synchronized isn't needed. Remove it and keep the lines inside.");
          case "case": case "default": this.fail(`This ${k.value} isn't inside a switch. Did the switch's { } close too early?`);
          case "enum": this.fail("An enum can't go inside a method. Move it into the class, next to your variables.");
          case "try": return this.tryStatement();
          case "throw": { this.next(); const e = this.expr(); this.expectOp(";"); return this.node("throw", k, { e }); }
          case "catch": case "finally": this.fail(`This ${k.value} doesn't have a try before it. Check the { } around the try.`);
          case "else": this.fail("This else doesn't have an if before it. Check the { } around the if.");
          case "class": this.fail("Classes can't go inside a method.");
          case "public": case "private": case "protected": case "static":
            this.fail(`"${k.value}" can't be used inside a method. Did a method or class end too early? Check your { }.`);
        }
      }
      if (k.type === "id" && this.isOp(":", 1)) { this.next(); this.next(); const s = this.statement(); s.label = k.value; return s; }
      if (this.isDeclStart()) {
        this.eatKw("final");
        const type = this.type(); const nameTok = this.expectId("a variable name");
        if (this.isOp("(")) this.fail("Methods can't be written inside another method. Move it outside runOpMode(), inside the class.", nameTok);
        const decls = this.declaratorsAfterName(type, nameTok); this.expectOp(";");
        return decls.length === 1 ? decls[0] : this.node("decls", k, { decls });
      }
      const e = this.expr();
      if (!["assign", "update", "call", "new", "ctorcall", "supercall"].includes(e.k)) {
        if (e.k === "bin" && e.op === "==") this.fail("This compares with == but doesn't use the result. To change a variable, use a single = .", k);
        this.fail("This line doesn't do anything on its own. A statement should change a variable (x = 5;) or call a method (sleep(500);).", k);
      }
      this.expectOp(";");
      return this.node("expr", k, { e });
    }
    tryStatement() {
      const k = this.next(); if (this.isOp("(")) this.fail("try with ( ) isn't supported in the Code Lab. Use a plain try { }.");
      const body = this.block(), catches = [];
      while (this.isKw("catch")) {
        const c = this.next(); this.expectOp("(", "after catch"); this.eatKw("final"); const types = [this.type()]; while (this.eatOp("|")) types.push(this.type());
        const name = this.expectId("a name for the exception, like e").value; this.expectOp(")", "to close the catch"); catches.push(this.node("catch", c, { types, name, body: this.block() }));
      }
      const fin = this.eatKw("finally") ? this.block() : null;
      if (!catches.length && !fin) this.fail("A try needs a catch after it, like catch (Exception e) { }.");
      return this.node("try", k, { body, catches, fin });
    }
    switchStatement() {
      const k = this.next(); this.expectOp("(", "after switch"); const e = this.expr(); this.expectOp(")", "to close the switch value"); this.expectOp("{", "to start the cases");
      const cases = []; let hasDefault = false;
      while (!this.isOp("}")) {
        const at = this.peek(); if (at.type === "eof") throw new CodeError("This switch is missing its closing }.", k.line, k.col);
        const labels = [];
        while (this.isKw("case") || this.isKw("default")) {
          const c = this.next();
          if (c.value === "default") { if (hasDefault) this.fail("A switch can only have one default.", c); hasDefault = true; labels.push(this.node("default", c)); }
          else {
            const v = this.binary(0); if (v.k === "member") this.fail(`In a case, write only the value's name: case ${v.name}: (without the part before the dot).`, c);
            labels.push(this.node("label", c, { e: v }));
          }
          if (this.isOp("->")) this.fail("Robots use an older Java, where a case ends with a colon : and not an arrow ->.");
          this.expectOp(":", `after ${c.value}`);
        }
        if (!labels.length) this.fail(`Every line in a switch belongs to a case. Start with case VALUE: before ${tokText(at)}.`, at);
        const body = []; while (!this.isKw("case") && !this.isKw("default") && !this.isOp("}")) { if (this.is("eof")) throw new CodeError("This switch is missing its closing }.", k.line, k.col); body.push(this.statement()); }
        cases.push({ labels, body });
      }
      this.next(); return this.node("switch", k, { e, cases });
    }
    forStatement() {
      const k = this.next(); this.expectOp("(", "after for");
      if (this.isDeclStart()) {
        const save = this.i; this.eatKw("final"); const type = this.type(); const nameTok = this.expectId("a variable name");
        if (this.eatOp(":")) { const arr = this.expr(); this.expectOp(")"); return this.node("foreach", k, { type, name: nameTok.value, arr, body: this.statement() }); }
        this.i = save;
      }
      let init = [];
      if (!this.isOp(";")) {
        if (this.isDeclStart()) { this.eatKw("final"); const type = this.type(); init = this.declaratorsAfterName(type, this.expectId("a variable name")); }
        else { do init.push(this.node("expr", this.peek(), { e: this.expr() })); while (this.eatOp(",")); }
      }
      this.expectOp(";");
      const c = this.isOp(";") ? null : this.expr(); this.expectOp(";");
      const upd = []; if (!this.isOp(")")) { do upd.push(this.expr()); while (this.eatOp(",")); }
      this.expectOp(")", "to close the for loop header");
      return this.node("for", k, { init, c, upd, body: this.statement() });
    }

    /* ---- expressions ---- */
    expr() { return this.assignment(); }
    /** x -> ..., () -> ..., or (a, b) -> ... */
    isLambda() {
      if (this.is("id") && this.isOp("->", 1)) return true;
      if (!this.isOp("(")) return false;
      let d = 0; for (let o = 0; ; o++) { const k = this.peek(o); if (k.type === "eof") return false; if (k.type !== "op") continue; if (k.value === "(") d++; else if (k.value === ")" && !--d) return this.isOp("->", o + 1); else if (k.value === ";" || k.value === "{") return false; }
    }
    lambda() {
      const k = this.peek(), params = [];
      if (this.is("id")) params.push(this.next().value);
      else { this.next(); if (!this.isOp(")")) do { this.eatKw("final"); if (!(this.is("id") && (this.isOp(",", 1) || this.isOp(")", 1)))) this.type(); params.push(this.expectId("a name").value); } while (this.eatOp(",")); this.expectOp(")"); }
      this.expectOp("->"); return this.node("lambda", k, { params, body: this.isOp("{") ? this.block() : this.expr() });
    }
    assignment() {
      if (this.isLambda()) return this.lambda();
      const left = this.ternary();
      const k = this.peek();
      if (k.type === "op" && ["=", "+=", "-=", "*=", "/=", "%=", "&=", "|=", "^=", "<<=", ">>=", ">>>="].includes(k.value)) {
        if (!["name", "member", "index"].includes(left.k)) this.fail(k.value === "=" ? "The left side of = must be a variable. To compare two values, use == ." : `The left side of ${k.value} must be a variable.`, k);
        this.next(); const value = this.isOp("{") ? this.fail("Curly-brace lists like {1, 2} only work when you first declare an array, like double[] a = {1, 2};") : this.assignment();
        return this.node("assign", k, { op: k.value, target: left, value });
      }
      if (k.type === "op" && k.value === "->") this.fail("This -> isn't in a place Java expects. A lambda looks like x -> x * 2 or () -> { ... }.");
      return left;
    }
    ternary() {
      const c = this.binary(0);
      if (this.isOp("?")) { const q = this.next(); const a = this.assignment(); this.expectOp(":", "in the ? : expression"); const b = this.assignment(); return this.node("cond", q, { c, a, b }); }
      return c;
    }
    binary(level) {
      const LEVELS = [["||"], ["&&"], ["|"], ["^"], ["&"], ["==", "!="], ["<", ">", "<=", ">=", "instanceof"], ["<<", ">>", ">>>"], ["+", "-"], ["*", "/", "%"]];
      if (level >= LEVELS.length) return this.unary();
      let left = this.binary(level + 1);
      for (;;) {
        const k = this.peek();
        const op = k.type === "op" ? k.value : k.type === "kw" && k.value === "instanceof" ? "instanceof" : null;
        if (!op || !LEVELS[level].includes(op)) return left;
        this.next();
        if (op === "instanceof") { left = this.node("instanceof", k, { e: left, type: this.type() }); continue; }
        const right = this.binary(level + 1);
        left = this.node(op === "&&" || op === "||" ? "logic" : "bin", k, { op, l: left, r: right });
      }
    }
    unary() {
      const k = this.peek();
      if (k.type === "op" && ["!", "-", "+", "~"].includes(k.value)) { this.next(); return this.node("unary", k, { op: k.value, e: this.unary() }); }
      if (k.type === "op" && (k.value === "++" || k.value === "--")) { this.next(); const target = this.unary(); this.checkTarget(target, k); return this.node("update", k, { op: k.value, prefix: true, target }); }
      // cast: (int) x, (double) x
      if (this.isOp("(") && this.peek(1).type === "kw" && PRIMS.has(this.peek(1).value) && this.isOp(")", 2)) {
        this.next(); const t = this.next().value; this.next();
        if (t === "void" || t === "var") this.fail(`You can't cast to ${t}.`, k);
        return this.node("cast", k, { type: t, e: this.unary() });
      }
      if (this.isOp("(") && this.is("id", undefined, 1)) { const t = this.castType(); if (t) return this.node("cast", k, { type: t, e: this.isLambda() ? this.lambda() : this.unary() }); }
      return this.postfix(this.primary());
    }
    /** (DcMotorEx) motor: a class name in ( ) with a value right after it. Moves past it if so. */
    castType() {
      const save = this.i; this.next(); let t = this.qualifiedName();
      if (this.isOp("<")) { try { t += this.generics(); } catch { this.i = save; return null; } }
      while (this.isOp("[") && this.isOp("]", 1)) { this.next(); this.next(); t += "[]"; }
      if (this.eatOp(")")) { const k = this.peek(); if (["id", "str", "num", "char"].includes(k.type) || (k.type === "kw" && ["this", "new", "super", "true", "false", "null"].includes(k.value)) || (k.type === "op" && k.value === "(")) return t; }
      this.i = save; return null;
    }
    checkTarget(t, tok) { if (!["name", "member", "index"].includes(t.k)) this.fail(`${tok.value} only works on a variable.`, tok); }
    postfix(e) {
      for (;;) {
        const k = this.peek();
        if (this.isOp(".")) {
          this.next();
          const n = this.peek();
          if (n.type === "id" || (n.type === "kw" && (n.value === "class" || n.value === "length" || n.value === "this"))) this.next();
          else this.fail(`Expected a name after the dot but found ${tokText(n)}.`);
          if (this.isOp("(")) { e = this.node("call", n, { obj: e, name: n.value, args: this.args() }); continue; }
          e = this.node("member", n, { obj: e, name: n.value }); continue;
        }
        if (this.isOp("::")) { this.next(); e = this.node("mref", k, { obj: e, name: this.eatKw("new") ? "new" : this.expectId("a method name").value }); continue; }
        if (this.isOp("[")) { this.next(); const idx = this.expr(); this.expectOp("]", "to close the array index"); e = this.node("index", k, { obj: e, idx }); continue; }
        if (this.isOp("++") || this.isOp("--")) { this.next(); this.checkTarget(e, k); e = this.node("update", k, { op: k.value, prefix: false, target: e }); continue; }
        return e;
      }
    }
    args() {
      this.expectOp("("); const a = [];
      if (!this.isOp(")")) { do { if (this.isOp(")")) this.fail("There's an extra comma before )."); a.push(this.expr()); } while (this.eatOp(",")); }
      this.expectOp(")", "to finish the method call");
      return a;
    }
    primary() {
      const k = this.peek();
      switch (k.type) {
        case "num": this.next(); return this.node("lit", k, { v: k.value.v, t: k.value.t });
        case "str": this.next(); return this.node("lit", k, { v: k.value, t: "String" });
        case "char": this.next(); return this.node("lit", k, { v: k.value, t: "char" });
        case "id":
          this.next();
          if (this.isOp("(")) return this.node("call", k, { obj: null, name: k.value, args: this.args() });
          return this.node("name", k, { name: k.value });
        case "kw":
          if (k.value === "true" || k.value === "false") { this.next(); return this.node("lit", k, { v: k.value === "true", t: "boolean" }); }
          if (k.value === "null") { this.next(); return this.node("lit", k, { v: null, t: "null" }); }
          if (k.value === "this" || k.value === "super") {
            this.next(); if (this.isOp("(")) return this.node("ctorcall", k, { which: k.value, args: this.args() });
            if (k.value === "this") return this.node("this", k);
            this.expectOp(".", "after super"); const n = this.expectId("a method name"); if (!this.isOp("(")) this.fail("Use this. for variables. super. is for calling a method from the class you extend.", n);
            return this.node("supercall", k, { name: n.value, args: this.args() });
          }
          if (k.value === "new") return this.newExpr();
          if (PRIMS.has(k.value)) this.fail(`"${k.value}" is a type. To make a variable, write ${k.value} name = value; on its own line.`);
          if (k.value === "switch") this.fail("Robots use an older Java, where a switch can't give back a value. Make the variable first, then set it inside each case.");
          this.fail(`"${k.value}" can't be used here.`);
          break;
        case "op":
          if (k.value === "(") { this.next(); const e = this.expr(); this.expectOp(")", "to close the parentheses"); return e; }
          if (k.value === ")") this.fail("There's an extra ) here, or something is missing before it.");
          if (k.value === ";") this.fail("Something is missing before this ;");
          this.fail(`Didn't expect ${tokText(k)} here.`);
          break;
        case "eof": this.fail("The code ends too early. Is a } or ) missing?");
      }
      this.fail(`Didn't expect ${tokText(k)} here.`);
    }
    newExpr() {
      const k = this.next();
      const p = this.peek(); let type;
      if (p.type === "kw" && PRIMS.has(p.value)) type = this.next().value;
      else type = this.qualifiedName();
      if (this.isOp("[")) {
        if (this.isOp("]", 1)) { this.next(); this.next(); let t = type + "[]"; while (this.isOp("[") && this.isOp("]", 1)) { this.next(); this.next(); t += "[]"; } return this.node("newarr", k, { type: t, size: null, init: this.arrayLiteral() }); }
        const sizes = []; let t = type;
        while (this.isOp("[") && !this.isOp("]", 1)) { this.next(); sizes.push(this.expr()); this.expectOp("]"); t += "[]"; }
        while (this.isOp("[") && this.isOp("]", 1)) { this.next(); this.next(); t += "[]"; }
        return this.node("newarr", k, { type: t, sizes, init: null });
      }
      if (this.isOp("<")) type += this.generics();
      const n = this.node("new", k, { type, args: this.args() });
      if (this.isOp("{")) { const c = n.body = this.newDecl("", k.line); c.superName = type; c.anon = true; this.classBody(c); }
      return n;
    }
  }

  function parse(src) {
    const p = new Parser(lex(src));
    return p.program();
  }

  /* ------------------------------------------------------------------ Values */
  const V = (v, t) => ({ v, t });
  const VOID = V(undefined, "void");
  const NUMERIC = new Set(["int", "long", "double", "char"]);
  const isIntish = (t) => t === "int" || t === "long" || t === "char";
  const toInt32 = (x) => x | 0;
  /** A double cast to int stops at the biggest (or smallest) int instead of wrapping around. */
  const toInt = (n) => (Number.isNaN(n) ? 0 : Math.trunc(Math.max(-2147483648, Math.min(2147483647, n))) | 0);
  const prettyType = (t) => (t === "null" ? "null" : t);
  /** "an int", "a DcMotor": a value (or type name) with the right word in front. */
  const an = (x) => { const w = typeof x === "string" ? x : x.t === "obj" ? (x.v.__this ? "your OpMode" : x.v.__cls) : x.t === "array" ? `${x.v.elem}[] array` : x.t; return w === "null" || w.startsWith("your ") ? w : `${/^([aeio]|I[A-Z])/i.test(w) ? "an" : "a"} ${w}`; };
  const An = (x) => { const w = an(x); return w[0].toUpperCase() + w.slice(1); };
  const numOf = (x) => (x.t === "char" ? x.v.charCodeAt(0) : x.v);

  /** Java's Double.toString, close enough for telemetry and tests. */
  function fmtDouble(d) {
    if (Number.isNaN(d)) return "NaN";
    if (!Number.isFinite(d)) return d > 0 ? "Infinity" : "-Infinity";
    if (d === 0) return Object.is(d, -0) ? "-0.0" : "0.0";
    const a = Math.abs(d);
    if (a >= 1e-3 && a < 1e7) { const s = String(d); return s.includes(".") || s.includes("e") ? s : s + ".0"; }
    let [m, e] = d.toExponential().split("e"); if (!m.includes(".")) m += ".0";
    return `${m}E${Number(e)}`;
  }
  function toStr(x) {
    switch (x.t) {
      case "double": return fmtDouble(x.v);
      case "int": case "long": return String(x.v);
      case "boolean": return x.v ? "true" : "false";
      case "String": case "char": return x.v;
      case "null": return "null";
      case "array": return `[${x.v.elem}[] of ${x.v.items.length}]`;
      default: return x.v?.__str ? x.v.__str() : x.v?.__cls || String(x.v);
    }
  }
  /** String.format with %d %f %.2f %s %b %n %% and widths like %5.1f */
  function jformat(fmt, args, line) {
    let i = 0;
    return fmt.replace(/%([-0+ ]*)(\d+)?(?:\.(\d+))?([dfsbxn%])/g, (all, flags, width, prec, conv) => {
      if (conv === "%") return "%"; if (conv === "n") return "\n";
      if (i >= args.length) throw new CodeError(`String.format has ${all} but not enough values after the text.`, line);
      const a = args[i++]; let s;
      if (conv === "d") { if (!isIntish(a.t)) throw new CodeError(`%d needs a whole number (int), but got ${an(a)}. Use %.2f for decimals.`, line); s = String(numOf(a)); if (flags.includes("+") && numOf(a) >= 0) s = "+" + s; }
      else if (conv === "f") { if (!NUMERIC.has(a.t)) throw new CodeError(`%f needs a number, but got ${an(a)}.`, line); s = Number(numOf(a)).toFixed(prec == null ? 6 : Number(prec)); if (flags.includes("+") && numOf(a) >= 0) s = "+" + s; }
      else if (conv === "x") s = (numOf(a) >>> 0).toString(16);
      else if (conv === "b") s = String(a.t === "boolean" ? a.v : a.v != null);
      else s = toStr(a);
      if (width && s.length < Number(width) && flags.includes("0") && /^[-+]/.test(s) && conv !== "s" && !flags.includes("-")) s = s[0] + s.slice(1).padStart(Number(width) - 1, "0"); // the sign goes before the zeros
      if (width && s.length < Number(width)) s = flags.includes("-") ? s.padEnd(Number(width)) : s.padStart(Number(width), flags.includes("0") && conv !== "s" ? "0" : " ");
      return s;
    });
  }

  /** Small edit distance for "did you mean" hints. */
  function lev(a, b) {
    a = a.toLowerCase(); b = b.toLowerCase();
    const d = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } }
    return d[b.length];
  }
  function suggest(name, options) {
    let best = null, bd = 99;
    for (const o of options) { if (!o || o.startsWith("__") || o === name) continue; const s = o.toLowerCase() === name.toLowerCase() ? 0 : o.length === name.length && [...o].sort().join() === [...name].sort().join() ? 1 : lev(name, o); if (s < bd) { bd = s; best = o; } }
    if (!best) return null;
    if (bd === 0) return best; // same word, different capital letters
    return name.length >= 3 && bd <= Math.max(1, Math.floor(name.length / 3)) ? best : null;
  }
  const didYouMean = (name, opts) => { const s = suggest(name, opts); return s ? ` Did you mean ${s}?` : ""; };

  /* ------------------------------------------------------------------ Standard library */
  const num = (x, fn, line) => { if (!NUMERIC.has(x.t)) throw new CodeError(`${fn} needs a number, but got ${an(x)}.`, line); return numOf(x); };
  const widest = (...a) => (a.some((x) => x.t === "double") ? "double" : a.some((x) => x.t === "long") ? "long" : "int");
  function hostObj(cls, members, extra) { return Object.assign({ __cls: cls, __m: members.m || {}, __f: members.f || {} }, extra); }
  const D = (fn) => (args, line, name) => V(fn(...args.map((a) => num(a, `Math.${name}`, line))), "double");
  const NOT_HERE = { stream: "The Code Lab can't do streams. Use a for loop: for (double x : list) { ... }" };
  const mathLib = hostObj("Math", {
    f: { PI: V(Math.PI, "double"), E: V(Math.E, "double") },
    m: {
      abs: (a, line) => { const x = a[0]; num(x, "Math.abs", line); return V(Math.abs(numOf(x)), x.t === "char" ? "int" : x.t); },
      max: (a, line) => V(Math.max(num(a[0], "Math.max", line), num(a[1], "Math.max", line)), widest(a[0], a[1])),
      min: (a, line) => V(Math.min(num(a[0], "Math.min", line), num(a[1], "Math.min", line)), widest(a[0], a[1])),
      round: (a, line) => { const x = num(a[0], "Math.round", line); return V(Math.floor(x + 0.5), "long"); },
      floor: D(Math.floor), ceil: D(Math.ceil), sqrt: D(Math.sqrt), cbrt: D(Math.cbrt), rint: D((x) => { const r = Math.round(x); return Math.abs(x % 1) === 0.5 && r % 2 ? r - 1 : r; }), pow: D(Math.pow), sin: D(Math.sin), cos: D(Math.cos), tan: D(Math.tan),
      asin: D(Math.asin), acos: D(Math.acos), atan: D(Math.atan), atan2: D(Math.atan2), hypot: D(Math.hypot), exp: D(Math.exp), log: D(Math.log), log10: D(Math.log10),
      floorMod: (a, line) => { const x = num(a[0], "Math.floorMod", line), y = num(a[1], "Math.floorMod", line); if (!y) throw new CodeError("ArithmeticException: / by zero.", line); return V(((x % y) + y) % y, widest(a[0], a[1])); },
      floorDiv: (a, line) => { const x = num(a[0], "Math.floorDiv", line), y = num(a[1], "Math.floorDiv", line); if (!y) throw new CodeError("ArithmeticException: / by zero.", line); return V(Math.floor(x / y), widest(a[0], a[1])); },
      toRadians: D((d) => (d * Math.PI) / 180), toDegrees: D((r) => (r * 180) / Math.PI), signum: D(Math.sign), random: () => V(Math.random(), "double"),
    },
  });
  const rangeLib = hostObj("Range", {
    m: { clip: (a, line) => { const [x, lo, hi] = a.map((v) => num(v, "Range.clip", line)); return V(Math.min(hi, Math.max(lo, x)), widest(...a)); },
      scale: (a, line) => { const [n, x1, x2, y1, y2] = a.map((v) => num(v, "Range.scale", line)); return V(y1 + ((n - x1) * (y2 - y1)) / (x2 - x1), "double"); } },
  });
  const stringLib = hostObj("String", { m: {
    format: (a, line) => { if (a[0]?.v?.__cls === "Locale") a = a.slice(1); if (!a.length || a[0].t !== "String") throw new CodeError("String.format needs text first, like String.format(\"%.2f\", x).", line); return V(jformat(a[0].v, a.slice(1), line), "String"); },
    valueOf: (a) => V(toStr(a[0]), "String"),
    join: (a) => V((a.length === 2 && itemsOf(a[1]) ? itemsOf(a[1]) : a.slice(1)).map(toStr).join(toStr(a[0])), "String"),
  } });
  const wrap = (cls, parse) => hostObj(cls, { m: { parseInt: (a, line) => parse(a, line), parseDouble: (a, line) => parse(a, line), toString: (a) => V(toStr(a[0]), "String"), valueOf: (a, line) => (NUMERIC.has(a[0].t) ? V(numOf(a[0]), cls === "Integer" ? "int" : "double") : parse(a, line)), compare: (a, line) => V(Math.sign(num(a[0], `${cls}.compare`, line) - num(a[1], `${cls}.compare`, line)), "int"), max: (a, line) => mathLib.__m.max(a, line), min: (a, line) => mathLib.__m.min(a, line) }, f: cls === "Integer" ? { MAX_VALUE: V(2147483647, "int"), MIN_VALUE: V(-2147483648, "int") } : { MAX_VALUE: V(Number.MAX_VALUE, "double"), POSITIVE_INFINITY: V(Infinity, "double"), NEGATIVE_INFINITY: V(-Infinity, "double"), NaN: V(NaN, "double") } });
  const integerLib = wrap("Integer", (a, line) => { const n = Number(a[0].v); if (a[0].t !== "String" || !/^[-+]?\d+$/.test(a[0].v) || n > 2147483647 || n < -2147483648) throw new CodeError(`NumberFormatException: "${a[0].v}" isn't a whole number.`, line); return V(n | 0, "int"); });
  const doubleLib = wrap("Double", (a, line) => { const n = Number(a[0].v); if (Number.isNaN(n)) throw new CodeError(`NumberFormatException: "${a[0].v}" isn't a number.`, line); return V(n, "double"); });
  const STRING_METHODS = {
    __proto__: null, toString: (s) => V(s, "String"),
    length: (s) => V(s.length, "int"), isEmpty: (s) => V(s.length === 0, "boolean"), toUpperCase: (s) => V(s.toUpperCase(), "String"), toLowerCase: (s) => V(s.toLowerCase(), "String"), trim: (s) => V(s.trim(), "String"),
    equals: (s, a) => V(a[0].t === "String" && a[0].v === s, "boolean"), equalsIgnoreCase: (s, a) => V(a[0].t === "String" && a[0].v.toLowerCase() === s.toLowerCase(), "boolean"),
    contains: (s, a) => V(s.includes(toStr(a[0])), "boolean"), startsWith: (s, a) => V(s.startsWith(toStr(a[0])), "boolean"), endsWith: (s, a) => V(s.endsWith(toStr(a[0])), "boolean"),
    indexOf: (s, a) => V(s.indexOf(toStr(a[0])), "int"), charAt: (s, a, line) => { const i = numOf(a[0]); if (i < 0 || i >= s.length) throw new CodeError(`StringIndexOutOfBoundsException: index ${i}, but the text has ${s.length} characters.`, line); return V(s[i], "char"); },
    substring: (s, a, line) => { const b = numOf(a[0]), e = a[1] ? numOf(a[1]) : s.length; if (b < 0 || e > s.length || b > e) throw new CodeError(`StringIndexOutOfBoundsException: substring(${b}, ${e}) on text of length ${s.length}.`, line); return V(s.slice(b, e), "String"); },
    split: (s, a) => { let re; try { re = new RegExp(toStr(a[0])); } catch { re = toStr(a[0]); } const l = s.split(re); while (l.length > 1 && l[l.length - 1] === "") l.pop(); return V({ elem: "String", items: l.map((x) => V(x, "String")) }, "array"); },
    concat: (s, a) => V(s + toStr(a[0]), "String"), lastIndexOf: (s, a) => V(s.lastIndexOf(toStr(a[0])), "int"), toCharArray: (s) => V({ elem: "char", items: [...s].map((c) => V(c, "char")) }, "array"),
    matches: (s, a, line) => { try { return V(new RegExp(`^(?:${toStr(a[0])})$`).test(s), "boolean"); } catch { throw new CodeError(`PatternSyntaxException: "${toStr(a[0])}" isn't a pattern Java understands.`, line); } },
    replace: (s, a) => V(s.split(toStr(a[0])).join(toStr(a[1])), "String"), compareTo: (s, a) => { const o = toStr(a[0]); let i = 0; while (i < s.length && i < o.length && s[i] === o[i]) i++; return V(i < s.length && i < o.length ? s.charCodeAt(i) - o.charCodeAt(i) : s.length - o.length, "int"); },
  };

  /** How many values each library method takes: [fewest, most], or one number for both. */
  const ARGS = { __proto__: null, floorMod: 2, floorDiv: 2, compare: 2, sum: 2, split: [1, 2], join: [2, 99], lastIndexOf: 1, concat: 1, matches: 1, toCharArray: 0, toString: 1, random: 0, max: 2, min: 2, pow: 2, atan2: 2, hypot: 2, clip: 3, scale: 5, format: [1, 99], length: 0, isEmpty: 0, toUpperCase: 0, toLowerCase: 0, trim: 0, substring: [1, 2], replace: 2 };
  function checkArgs(owner, name, n, line) {
    const a = ARGS[name] ?? 1, [lo, hi] = Array.isArray(a) ? a : [a, a]; if (n >= lo && n <= hi) return;
    throw new CodeError(`${owner}${name} needs ${lo === hi ? lo : hi > 9 ? `at least ${lo}` : `${lo} or ${hi}`} value${hi === 1 ? "" : "s"} in the ( ), but got ${n}.`, line);
  }
  /* ---- lists, maps, and other helpers from java.util ---- */
  const itemsOf = (x) => (x?.t === "array" ? x.v.items : x?.v?.__items ? x.v.__items() : null);
  /** Same value, the way .equals() works on numbers, text, and objects. */
  const alike = (a, b) => (NUMERIC.has(a.t) && NUMERIC.has(b.t) ? numOf(a) === numOf(b) : a.t === "null" || b.t === "null" ? a.t === b.t : a.v === b.v);
  const keyOf = (x) => (x.t === "obj" ? x.v : `${x.t === "String" ? "s" : "v"}:${toStr(x)}`);
  const need = (a, lo, hi, what, line) => { if (a.length < lo || a.length > hi) throw new CodeError(`${what} needs ${lo === hi ? lo : `${lo} or ${hi}`} value${hi === 1 ? "" : "s"} in the ( ), but got ${a.length}.`, line); };
  /** Sorts with Java's rules. cmp is a lambda, or nothing for smallest first. */
  function* sorted(items, cmp, it, line) {
    const less = function* (a, b) {
      if (cmp && cmp.t !== "null") return numOf(yield* it.invoke(cmp, "compare", [a, b], { line })) < 0;
      if (NUMERIC.has(a.t) && NUMERIC.has(b.t)) return numOf(a) < numOf(b); if (a.t === "String" && b.t === "String") return a.v < b.v;
      if (a.t === "obj" && a.v.__inst) return numOf(yield* it.invoke(a, "compareTo", [b], { line })) < 0;
      throw new CodeError(`ClassCastException: Java doesn't know how to sort a ${a.t === "obj" ? a.v.__cls : prettyType(a.t)}. Give sort a rule, like (a, b) -> Double.compare(a.x, b.x).`, line);
    };
    const out = []; for (const x of items) { let lo = 0, hi = out.length; while (lo < hi) { const m = (lo + hi) >> 1; if (yield* less(x, out[m])) hi = m; else lo = m + 1; } out.splice(lo, 0, x); } return out;
  }
  const LISTS = ["ArrayList", "LinkedList", "ArrayDeque", "Stack", "PriorityQueue"], SETS = ["HashSet", "LinkedHashSet", "TreeSet"], MAPS = ["HashMap", "LinkedHashMap", "TreeMap", "EnumMap"];
  function listObj(cls, items = [], elem = null, fixed = false) {
    const isSet = SETS.includes(cls);
    const o = hostObj(cls, {}, { __alias: isSet ? ["Set", "Collection", "Iterable"] : ["List", "Collection", "Iterable", "Queue", "Deque"], __elem: elem, __items: () => items, __str: () => `[${items.map(toStr).join(", ")}]` });
    const at = (x, line, n = items.length) => { if (!isIntish(x.t)) throw new CodeError(`A list position must be a whole number, but this is ${an(x)}.`, line); const i = numOf(x); if (i < 0 || i >= n) throw new CodeError(`IndexOutOfBoundsException: Index: ${i}, Size: ${items.length}. Positions start at 0.`, line); return i; };
    const fit = (x, line, it) => (o.__elem ? it.coerce(x, o.__elem, { line }, "Each item in this list") : x), locked = (line) => { if (fixed) throw new CodeError("UnsupportedOperationException: a list made with Arrays.asList can't grow or shrink. Use new ArrayList<>(...) around it.", line); };
    const has = (x) => items.findIndex((y) => alike(x, y)), B = (v) => V(v, "boolean"), I = (v) => V(v, "int");
    const first = (name, end, take, strict) => (a, line) => { if (!items.length) { if (strict) throw new CodeError(`NoSuchElementException: ${name}() on an empty ${cls}.`, line); return V(null, "null"); } if (take) locked(line); return end ? (take ? items.pop() : items[items.length - 1]) : take ? items.shift() : items[0]; };
    const push = (end) => (a, line, n, it) => { need(a, 1, 1, n, line); locked(line); const x = fit(a[0], line, it); if (end) items.push(x); else items.unshift(x); return n === "push" && cls === "Stack" ? x : B(true); };
    const add = (a, line, n, it) => { need(a, 1, 2, "add", line); locked(line); if (a.length === 2) { items.splice(at(a[0], line, items.length + 1), 0, fit(a[1], line, it)); return VOID; } const x = fit(a[0], line, it); if (isSet && has(x) >= 0) return B(false); items.push(x); if (cls === "TreeSet" || cls === "PriorityQueue") return (function* () { items = yield* sorted(items, null, it, line); return B(true); })(); return B(true); };
    Object.assign(o.__m, {
      add, size: () => I(items.length), isEmpty: () => B(!items.length), contains: (a) => B(has(a[0]) >= 0), clear: (a, line) => { locked(line); items.length = 0; return VOID; },
      addAll: (a, line, n, it) => { locked(line); const l = itemsOf(a[a.length - 1]); if (!l) throw new CodeError("addAll needs another list.", line); return (function* () { for (const x of [...l]) { const r = add([x], line, n, it); if (r?.next) yield* r; } return B(!!l.length); })(); },
      remove: (a, line) => { locked(line); if (!a.length) return first("remove", false, true, true)(a, line); if (!isSet && a[0].t === "int") return items.splice(at(a[0], line), 1)[0]; const i = has(a[0]); if (i >= 0) items.splice(i, 1); return B(i >= 0); },
      forEach: (a, line, n, it) => (function* () { for (const x of [...items]) yield* it.invoke(a[0], "accept", [x], { line }); return VOID; })(),
      removeIf: (a, line, n, it) => (function* () { const keep = []; for (const x of [...items]) if (!(yield* it.invoke(a[0], "test", [x], { line })).v) keep.push(x); const ch = keep.length !== items.length; items.length = 0; items.push(...keep); return B(ch); })(),
      toString: () => V(o.__str(), "String"), equals: (a) => { const l = itemsOf(a[0]); return B(!!l && l.length === items.length && items.every((x, i) => alike(x, l[i]))); },
      toArray: () => V({ elem: slotType(o.__elem || "Object"), items: [...items] }, "array"),
    });
    if (!isSet) Object.assign(o.__m, {
      get: (a, line) => { need(a, 1, 1, "get", line); return items[at(a[0], line)]; }, set: (a, line, n, it) => { need(a, 2, 2, "set", line); const i = at(a[0], line), was = items[i]; items[i] = fit(a[1], line, it); return was; },
      indexOf: (a) => I(has(a[0])), sort: (a, line, n, it) => (function* () { const l = yield* sorted(items, a[0], it, line); items.length = 0; items.push(...l); return VOID; })(),
      subList: (a, line) => { need(a, 2, 2, "subList", line); const i = at(a[0], line, items.length + 1), j = at(a[1], line, items.length + 1); return V(listObj("ArrayList", items.slice(i, j), o.__elem), "obj"); },
      push: push(cls === "Stack"), pop: first("pop", cls === "Stack", true, true), peek: first("peek", cls === "Stack", false), offer: push(true), poll: first("poll", false, true), addFirst: push(false), addLast: push(true), offerFirst: push(false), offerLast: push(true),
      removeFirst: first("removeFirst", false, true, true), removeLast: first("removeLast", true, true, true), pollFirst: first("pollFirst", false, true), pollLast: first("pollLast", true, true), getFirst: first("getFirst", false, false, true), getLast: first("getLast", true, false, true), peekFirst: first("peekFirst", false, false), peekLast: first("peekLast", true, false),
    });
    return o;
  }
  function mapObj(cls) {
    const m = new Map(), B = (v) => V(v, "boolean"), nul = V(null, "null");
    const rows = () => { const l = [...m.values()]; return cls === "TreeMap" ? l.sort(([a], [b]) => (NUMERIC.has(a.t) ? numOf(a) - numOf(b) : toStr(a) < toStr(b) ? -1 : 1)) : l; };
    const o = hostObj(cls, {}, { __alias: ["Map"], __elem: null, __kv: null, __str: () => `{${rows().map(([k, v]) => `${toStr(k)}=${toStr(v)}`).join(", ")}}` });
    const key = (x, line, it) => (o.__kv ? it.coerce(x, o.__kv[0], { line }, "This map's key") : x), val = (x, line, it) => (o.__kv ? it.coerce(x, o.__kv[1], { line }, "This map's value") : x);
    const put = (a, line, n, it) => { need(a, 2, 2, n, line); const k = key(a[0], line, it), was = m.get(keyOf(k)); if (n === "putIfAbsent" && was) return was[1]; m.set(keyOf(k), [k, val(a[1], line, it)]); return was ? was[1] : nul; };
    Object.assign(o.__m, {
      put, putIfAbsent: put, merge: (a, line, n, it) => (function* () { need(a, 3, 3, "merge", line); const k = key(a[0], line, it), was = m.get(keyOf(k)), v = was ? yield* it.invoke(a[2], "apply", [was[1], a[1]], { line }) : a[1]; m.set(keyOf(k), [k, val(v, line, it)]); return v; })(), get: (a, line) => { need(a, 1, 1, "get", line); return m.get(keyOf(a[0]))?.[1] || nul; }, getOrDefault: (a, line, n, it) => { need(a, 2, 2, "getOrDefault", line); return m.get(keyOf(a[0]))?.[1] || val(a[1], line, it); },
      containsKey: (a) => B(m.has(keyOf(a[0]))), containsValue: (a) => B(rows().some(([, v]) => alike(v, a[0]))), remove: (a) => { const was = m.get(keyOf(a[0])); m.delete(keyOf(a[0])); return was ? was[1] : nul; },
      size: () => V(m.size, "int"), isEmpty: () => B(!m.size), clear: () => { m.clear(); return VOID; }, toString: () => V(o.__str(), "String"),
      keySet: () => V(listObj("LinkedHashSet", rows().map(([k]) => k)), "obj"), values: () => V(listObj("ArrayList", rows().map(([, v]) => v), null, true), "obj"),
      entrySet: () => V(listObj("LinkedHashSet", rows().map(([k, v]) => V(hostObj("Entry", { m: { getKey: () => k, getValue: () => m.get(keyOf(k))?.[1] || v, setValue: (a, line, n, it) => { m.set(keyOf(k), [k, val(a[0], line, it)]); return v; } } }, { __alias: ["Map.Entry"], __str: () => `${toStr(k)}=${toStr(v)}` }), "obj"))), "obj"),
      forEach: (a, line, n, it) => (function* () { for (const [k, v] of rows()) yield* it.invoke(a[0], "accept", [k, v], { line }); return VOID; })(),
    });
    return o;
  }
  function builderObj(text) {
    let s = text; const o = hostObj("StringBuilder", {}, { __str: () => s }), me = V(o, "obj");
    Object.assign(o.__m, { append: (a, line) => { need(a, 1, 1, "append", line); s += toStr(a[0]); return me; }, toString: () => V(s, "String"), length: () => V(s.length, "int"), reverse: () => { s = [...s].reverse().join(""); return me; }, insert: (a) => { const i = numOf(a[0]); s = s.slice(0, i) + toStr(a[1]) + s.slice(i); return me; }, setLength: (a) => { s = s.slice(0, numOf(a[0])); return VOID; }, charAt: (a, line) => STRING_METHODS.charAt(s, a, line) });
    return o;
  }
  const excObj = (cls, msg) => hostObj(cls, { m: { getMessage: () => (msg == null ? V(null, "null") : V(msg, "String")), toString: () => V(msg == null ? cls : `${cls}: ${msg}`, "String"), printStackTrace: () => VOID } }, { __exc: true, __msg: msg, __str: () => (msg == null ? cls : `${cls}: ${msg}`) });
  /** Does catch (type) catch this exception? */
  const catches = (cls, t) => t === cls || t === "Throwable" || (/Exception$/.test(cls) && (t === "Exception" || (t === "RuntimeException" && cls !== "InterruptedException" && cls !== "IOException"))) || (t === "IndexOutOfBoundsException" && /^(Array|String)IndexOutOfBoundsException$/.test(cls)) || (t === "IllegalArgumentException" && cls === "NumberFormatException");
  /** The library's side of new ArrayList<>() and friends. */
  function construct(type, a, line) {
    const base = type.replace(/<.*/, ""), args = (type.match(/<(.*)>$/) || [])[1], from = a.length && itemsOf(a[0]);
    if (LISTS.includes(base) || SETS.includes(base)) {
      const l = listObj(base, [], args || null); for (const x of from || []) if (!SETS.includes(base) || !l.__items().some((y) => alike(x, y))) l.__items().push(x); return V(l, "obj");
    }
    if (MAPS.includes(base)) { const m = mapObj(base); if (args) m.__kv = splitArgs(args); return V(m, "obj"); }
    if (base === "StringBuilder" || base === "StringBuffer") return V(builderObj(a.length && a[0].t === "String" ? a[0].v : ""), "obj");
    if (/(Exception|Error)$/.test(base) && EXCEPTIONS.has(base)) return V(excObj(base, a.length && a[0].t === "String" ? a[0].v : null), "obj");
    if (base === "List" || base === "Map" || base === "Set") throw new CodeError(`${base} is only a description, so Java can't make one. Write new ${base === "List" ? "ArrayList" : base === "Map" ? "HashMap" : "HashSet"}<>() instead.`, line);
    return null;
  }
  /** "String,List<Double>" → ["String", "List<Double>"] */
  function splitArgs(s) { const l = []; let d = 0, at = 0; for (let i = 0; i <= s.length; i++) { if (i === s.length || (s[i] === "," && !d)) { l.push(s.slice(at, i)); at = i + 1; } else if (s[i] === "<") d++; else if (s[i] === ">") d--; } return l; }
  const arrOf = (x, what, line) => { if (x?.t !== "array") throw new CodeError(`${what} needs an array.`, line); return x.v; };
  const deep = (x) => (x.t === "array" ? `[${x.v.items.map(deep).join(", ")}]` : toStr(x));
  const arraysLib = hostObj("Arrays", { m: {
    asList: (a) => V(listObj("ArrayList", a.length === 1 && a[0].t === "array" ? a[0].v.items : [...a], null, true), "obj"), toString: (a, line) => (a[0]?.t === "null" ? V("null", "String") : V(`[${arrOf(a[0], "Arrays.toString", line).items.map(toStr).join(", ")}]`, "String")), deepToString: (a) => V(deep(a[0]), "String"),
    fill: (a, line, n, it) => { const l = arrOf(a[0], "Arrays.fill", line); l.items.fill(it.coerce(a[1], l.elem, { line }, "This array's value")); return VOID; }, sort: (a, line, n, it) => (function* () { const l = arrOf(a[0], "Arrays.sort", line), s = yield* sorted(l.items, a[1], it, line); l.items.splice(0, l.items.length, ...s); return VOID; })(),
    copyOf: (a, line) => { const l = arrOf(a[0], "Arrays.copyOf", line), n = numOf(a[1]); return V({ elem: l.elem, items: Array.from({ length: n }, (_, i) => l.items[i] || defaultFor(l.elem)) }, "array"); }, equals: (a, line) => { const x = arrOf(a[0], "Arrays.equals", line).items, y = arrOf(a[1], "Arrays.equals", line).items; return V(x.length === y.length && x.every((v, i) => alike(v, y[i])), "boolean"); },
  } });
  const biggest = (sign) => (a, line, n, it) => (function* () { const l = itemsOf(a[0]); if (!l?.length) throw new CodeError("NoSuchElementException: the list is empty.", line); const s = yield* sorted(l, a[1], it, line); return s[sign > 0 ? s.length - 1 : 0]; })();
  const collectionsLib = hostObj("Collections", { m: { sort: (a, line, n, it) => a[0].v.__m.sort([a[1] || V(null, "null")], line, n, it), max: biggest(1), min: biggest(-1), reverse: (a) => { itemsOf(a[0]).reverse(); return VOID; }, addAll: (a, line, n, it) => { for (const x of a.slice(1)) a[0].v.__m.add([x], line, n, it); return V(true, "boolean"); }, emptyList: () => V(listObj("ArrayList", [], null, true), "obj"), unmodifiableList: (a) => V(listObj("ArrayList", itemsOf(a[0]), null, true), "obj") } });
  for (const [n, base] of [["toBinaryString", 2], ["toHexString", 16], ["toOctalString", 8]]) integerLib.__m[n] = (a, line) => { need(a, 1, 1, n, line); return V((num(a[0], n, line) >>> 0).toString(base), "String"); };
  integerLib.__m.sum = (a, line) => V((num(a[0], "sum", line) + num(a[1], "sum", line)) | 0, "int"); integerLib.__m.signum = (a, line) => V(Math.sign(num(a[0], "signum", line)), "int");
  const longLib = hostObj("Long", { f: { MAX_VALUE: V(9223372036854775807, "long"), MIN_VALUE: V(-9223372036854775808, "long") }, m: { parseLong: (a, line) => { const n = Number(a[0].v); if (a[0].t !== "String" || !/^[-+]?\d+$/.test(a[0].v)) throw new CodeError(`NumberFormatException: "${a[0].v}" isn't a whole number.`, line); return V(n, "long"); }, toString: (a) => V(toStr(a[0]), "String") } });
  const booleanLib = hostObj("Boolean", { f: { TRUE: V(true, "boolean"), FALSE: V(false, "boolean") }, m: { parseBoolean: (a) => V(a[0].t === "String" && a[0].v.toLowerCase() === "true", "boolean"), toString: (a) => V(toStr(a[0]), "String") } });
  /** Comparator.comparingDouble(p -> p.x).reversed() and friends, for sorting. */
  const comparator = (it, run) => V(hostObj("Comparator", { m: {
    reversed: () => comparator(it, function* (a, n) { return yield* run([a[1], a[0]], n); }), compare: (a, line) => run(a, { line }),
    thenComparing: (b, line) => { const next = b[0]?.v?.__cls === "Comparator" ? b[0] : byKey(it, b[0]); return comparator(it, function* (a, n) { const r = yield* run(a, n); return numOf(r) ? r : yield* it.callFn(next.v.__fn, a, n || { line }); }); },
  } }, { __fn: { run }, __str: () => "Comparator" }), "obj");
  const order = (x, y, line) => { if (x.t === "null" || y.t === "null") throw new CodeError("NullPointerException: can't compare null while sorting.", line); if (x.t === "String" ? y.t !== "String" : !NUMERIC.has(x.t) || !NUMERIC.has(y.t)) throw new CodeError("Comparator needs numbers or text to compare.", line); const p = x.t === "String" ? x.v : numOf(x), q = y.t === "String" ? y.v : numOf(y); return V(p < q ? -1 : p > q ? 1 : 0, "int"); };
  const byKey = (it, f) => comparator(it, function* (a, n) { return order(yield* it.callFn(f.v.__fn, [a[0]], n), yield* it.callFn(f.v.__fn, [a[1]], n), n?.line); });
  const keyed = (a, line, n, it) => { if (!a[0]?.v?.__fn) throw new CodeError(`Comparator.${n} needs a rule, like Comparator.${n}(p -> p.x).`, line); return byKey(it, a[0]); };
  const comparatorLib = hostObj("Comparator", { m: { comparing: keyed, comparingDouble: keyed, comparingInt: keyed, comparingLong: keyed,
    naturalOrder: (a, line, n, it) => comparator(it, function* (x, m) { return order(x[0], x[1], m?.line); }), reverseOrder: (a, line, n, it) => comparator(it, function* (x, m) { return order(x[1], x[0], m?.line); }) } });
  const localeLib = hostObj("Locale", { f: Object.fromEntries(["US", "ENGLISH", "ROOT", "UK"].map((n) => [n, V(hostObj("Locale", {}, { __str: () => n }), "obj")])), m: { getDefault: () => V(hostObj("Locale", {}), "obj") } });
  const listLib = (n) => hostObj(n, { m: { of: (a) => V(listObj(n === "Set" ? "LinkedHashSet" : "ArrayList", [...a], null, true), "obj") } });
  const EXCEPTIONS = new Set(["Throwable", "Exception", "RuntimeException", "IllegalArgumentException", "IllegalStateException", "NullPointerException", "ArithmeticException", "IndexOutOfBoundsException", "ArrayIndexOutOfBoundsException", "StringIndexOutOfBoundsException", "NumberFormatException", "ClassCastException", "UnsupportedOperationException", "InterruptedException", "IOException", "NoSuchElementException", "NegativeArraySizeException", "TargetPositionNotSetException", "Error", "StackOverflowError"]);

  /** Only things we put there ourselves, not the extras every JavaScript object has (toString, constructor and so on). */
  const own = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const LIBS = new Set(["Math", "Range", "String", "Integer", "Double"]);

  const KNOWN_TYPES = new Set([...LISTS, ...SETS, ...MAPS, ...EXCEPTIONS, "Locale", "List", "Collection", "Iterable", "Queue", "Deque", "Set", "Map", "Map.Entry", "Entry", "StringBuilder", "StringBuffer", "Runnable", "Callable", "Supplier", "BooleanSupplier", "DoubleSupplier", "IntSupplier", "Consumer", "BiConsumer", "DoubleConsumer", "Function", "BiFunction", "Predicate", "UnaryOperator", "Thread", "DoubleUnaryOperator", "DoubleBinaryOperator", "Comparator", "Comparable", "LinearOpMode", "OpMode", "Long", "Character", "Float", "Number", "int", "long", "short", "byte", "double", "float", "boolean", "char", "String", "var", "void", "Object", "Integer", "Double", "Boolean"]);
  const BOXED = { Integer: "int", Double: "double", Boolean: "boolean", Long: "long", Float: "double", Character: "char", CharSequence: "String" };
  const normType = (t) => (t === "float" ? "double" : t === "short" || t === "byte" ? "int" : BOXED[t] || t);
  /** Like normType, but Integer, Double, and friends stay as they are, because unlike int and double they can be null. */
  const slotType = (t) => (BOXED[t] && t !== "CharSequence" ? t : normType(t));
  const defaultFor = (t) => (t === "boolean" ? V(false, "boolean") : t === "double" ? V(0, "double") : t === "int" || t === "long" ? V(0, t) : t === "char" ? V("\0", "char") : V(null, "null"));

  /* ------------------------------------------------------------------ Interpreter */
  const BREAK = { sig: "break" }, CONTINUE = { sig: "continue" };
  const TICK = { tick: true };

  class Scope {
    constructor(parent, isMethodRoot = false) { this.vars = new Map(); this.parent = parent; this.isMethodRoot = isMethodRoot; }
    find(name) { for (let s = this; s; s = s.parent) if (s.vars.has(name)) return s.vars.get(name); return null; }
    findLocal(name) { for (let s = this; s; s = s.parent) { if (s.vars.has(name)) return s.vars.get(name); if (s.isMethodRoot) return null; } return null; }
    /** The object this code belongs to (Java's "this"), or null in the OpMode itself. */
    self() { for (let s = this; s; s = s.parent) if (s.inst) return s.inst; return null; }
    names() { const n = []; for (let s = this; s; s = s.parent) n.push(...s.vars.keys()); return n; }
  }

  /** Add-on libraries and cameras teams use. They can't run here, and that isn't the student's mistake, so say so. */
  const ADDONS = [["Road Runner", "MecanumDrive SampleMecanumDrive TankDrive Pose2d Vector2d Action Actions SequentialAction ParallelAction SleepAction InstantAction Trajectory TrajectorySequence TrajectoryActionBuilder"], ["Pedro Pathing", "Follower Pose Path PathChain PathBuilder BezierLine BezierCurve Point PathCallback"], ["FTC Dashboard", "FtcDashboard MultipleTelemetry TelemetryPacket"],
    ["FTCLib", "PIDController PIDFController MotorEx ServoEx GamepadEx CommandOpMode CommandScheduler SubsystemBase CommandBase InstantCommand SequentialCommandGroup"], ["NextFTC", "NextFTCOpMode"], ["a camera", "VisionPortal AprilTagProcessor AprilTagDetection AprilTagLibrary WebcamName CameraName OpenCvCamera OpenCvPipeline OpenCvWebcam VisionProcessor ColorBlobLocatorProcessor PredominantColorProcessor Limelight3A LLResult LLResultTypes HuskyLens TfodProcessor"], ["an odometry computer", "GoBildaPinpointDriver SparkFunOTOS Pose2D Pose3D"], ["a light controller", "RevBlinkinLedDriver"]];
  const OLD_IMU = "BNO055IMU.Parameters BNO055IMU.AngleUnit Orientation AxesOrder AxesReference Acceleration".split(" ");
  const addOn = (name) => { if (OLD_IMU.includes(String(name))) return `${name} is from the older way to read the IMU. Newer code uses the IMU class: imu.getRobotYawPitchRollAngles().getYaw(AngleUnit.DEGREES).`; const a = ADDONS.find(([, l]) => l.split(" ").includes(String(name).split(".")[0])); return a ? `${name} needs ${/^an? /.test(a[0]) ? a[0] : `the ${a[0]} library`}, which the Code Lab doesn't have. Take those lines out to try the rest of your code.` : ""; };

  class Interp {
    /**
     * host = { globals: { name: V }, builtins: { name(args, line) -> V | generator }, types: Set of extra type names,
     *          construct(type, args, line) -> V, onLine(line) }
     */
    constructor(program, host = {}) {
      this.p = program; this.host = host; this.depth = 0; this.curLine = 0; this.stack = []; this.curScope = null;
      this.globals = Object.assign(Object.create(null), { Math: V(mathLib, "obj"), Range: V(rangeLib, "obj"), String: V(stringLib, "obj"), Integer: V(integerLib, "obj"), Double: V(doubleLib, "obj"),
        Long: V(longLib, "obj"), Boolean: V(booleanLib, "obj"), Arrays: V(arraysLib, "obj"), Collections: V(collectionsLib, "obj"), Locale: V(localeLib, "obj"), Comparator: V(comparatorLib, "obj"), List: V(listLib("List"), "obj"), Set: V(listLib("Set"), "obj") }, host.globals || {});
      this.types = new Set([...KNOWN_TYPES, ...(host.types || [])]);
      this.cls = new Scope(null); this.cstate = new Map(); this.decls = new Map(); this.main = V({ __cls: "this", __this: true, __alias: [program.className, ...(program.supers || []), program.superName, "LinearOpMode", "OpMode"].filter(Boolean) }, "obj");
      if (program.className) { this.types.add(program.className); this.globals[program.className] = this.main; }
      for (const d of program.classes || []) {
        if (this.types.has(d.className)) throw new CodeError(`${d.className} is already the name of a type. Give your class a different name.`, d.line);
        this.types.add(d.className); this.decls.set(d.className, d); this.globals[d.className] = V(hostObj(d.className, {}, { __static: d, __str: () => `class ${d.className}` }), "obj");
      }
      for (const d of program.enums || []) {
        if (this.types.has(d.name)) throw new CodeError(`${d.name} is already the name of a type. Give your enum a different name.`, d.line);
        const f = {}, all = d.values.map((n, i) => (f[n] = V(hostObj(d.name, { m: {
          name: () => V(n, "String"), toString: () => V(n, "String"), ordinal: () => V(i, "int"), equals: (a) => V(a[0]?.v === f[n].v, "boolean"),
        } }, { __enum: n, __str: () => n }), "obj")));
        for (const x of all) { x.v.__m.compareTo = (a) => V(x.v.__m.ordinal().v - (a[0]?.v?.__m?.ordinal?.().v ?? 0), "int"); x.v.__m.hashCode = x.v.__m.ordinal; }
        this.types.add(d.name);
        this.globals[d.name] = V(hostObj(`enum ${d.name}`, { f, m: { values: () => V({ elem: d.name, items: [...all] }, "array"), valueOf: (a, line) => { const v = own(f, a[0]?.v); if (!v) throw new CodeError(`IllegalArgumentException: ${d.name} doesn't have a value called ${a[0]?.v}.`, line); return v; } } }, d.decl ? { __static: d.decl } : {}), "obj");
        if (d.decl) { this.decls.set(d.name, d.decl); d.decl.isEnum = true; this.cstate.set(d.decl, { ready: false, scope: null, values: d, all }); for (const x of all) Object.assign(x.v, { __inst: true, __decl: d.decl, __alias: d.decl.interfaces }); }
      }
      for (const d of this.decls.values()) { const s = d.superName?.replace(/<.*/, ""); if (s && !this.decls.has(s)) throw new CodeError(/OpMode$/.test(s) ? `Only one OpMode can run at a time. ${d.className} is a second one, so remove it or paste it on its own.` : `${d.className} extends ${s}, but the Code Lab can only extend classes you wrote yourself.`, d.line); }
    }
    err(msg, node) { return new CodeError(msg, node?.line ?? this.curLine, node?.col); }
    /** What's in scope right now: the current method's variables (outer blocks first) and the class fields. */
    snapshot() {
      const scopes = [];
      for (let s = this.curScope; s && s !== this.cls; s = s.parent) { scopes.unshift(s); if (s.isMethodRoot) break; }
      const locals = [], seen = new Map();
      for (const s of scopes) for (const [name, slot] of s.vars) { if (seen.has(name)) locals[seen.get(name)] = { name, type: slot.type, v: slot.v }; else { seen.set(name, locals.length); locals.push({ name, type: slot.type, v: slot.v }); } }
      const me = this.curScope?.self(), fields = [...(me?.v.scope?.vars || []), ...this.cls.vars].map(([name, slot]) => ({ name, type: slot.type, v: slot.v, field: true }));
      return { method: this.stack[this.stack.length - 1] || "", stack: [...this.stack], locals, fields };
    }

    /* ---- type checks ---- */
    checkTypeName(t, node) {
      const base = t.replace(/<.*>/, "").replace(/\[\]/g, ""); if (t.includes("<")) for (const a of splitArgs(t.slice(t.indexOf("<") + 1, t.lastIndexOf(">")))) if (a) this.checkTypeName(a, node);
      if (!this.types.has(base) && !this.types.has(base.split(".")[0])) throw this.err(addOn(base) || (base === "record" ? "Robots use an older Java without records. Make a small class with a constructor instead." : "") || `Java doesn't know a type called ${base}.${didYouMean(base, [...this.types]) || (/^[A-Z]/.test(base) && this.host.own ? " If it's a class from another file, paste that file in too." : "")}`, node);
    }
    /** Converts a value for storing in a variable of type t (Java assignment rules). */
    coerce(x, t, node, what = "this variable") {
      if (x.t === "null" && slotType(t) in BOXED) return x;
      t = t.endsWith("[]") ? t : normType(t);
      if (t === "var") return x;
      if (t.endsWith("[]")) {
        if (x.t === "null") return x;
        if (x.t !== "array") throw this.err(`${what} is ${an(t)} (an array), but the value is ${an(x)}.`, node);
        if (slotType(x.v.elem) !== slotType(t.slice(0, -2)) && !(x.v.elem !== "int" && x.v.elem !== "double" && !x.v.elem.endsWith("[]") && x.v.items.every((i) => i.t === "null" || (i.t === "obj" && this.isA(i, t.slice(0, -2)))))) throw this.err(`${what} is ${an(t)}, but the array holds ${x.v.elem} values.`, node);
        return x;
      }
      switch (t) {
        case "double": if (NUMERIC.has(x.t)) return V(numOf(x), "double"); break;
        case "long": if (x.t === "int" || x.t === "long" || x.t === "char") return V(numOf(x), "long"); if (x.t === "double") throw this.err(`${what} is a long, but this value is a double (it can have decimals). Java won't drop the decimals for you: use (long) or Math.round(...).`, node); break;
        case "int": if (x.t === "int") return x; if (x.t === "char") return V(numOf(x), "int");
          if (x.t === "double") throw this.err(`${what} is an int (whole numbers only), but this value is a double. Java won't drop the decimals for you: use (int) to cut them off, or (int) Math.round(...) to round.`, node);
          if (x.t === "long") throw this.err(`${what} is an int, but this value is a long. Math.round(...) gives a long, so write (int) Math.round(...).`, node); break;
        case "boolean": if (x.t === "boolean") return x; break;
        case "char": if (x.t === "char") return x; break;
        case "String": if (x.t === "String" || x.t === "null") return x; break;
        case "Object": return x;
        default:
          if (x.t === "null") return x;
          if (t.includes("<")) {
            const base = t.slice(0, t.indexOf("<")), args = splitArgs(t.slice(t.indexOf("<") + 1, -1)).filter(Boolean); this.coerce(x, base, node, what);
            if (x.t === "obj" && args.length === 1 && x.v.__items && !x.v.__elem) { x.v.__elem = args[0]; const l = x.v.__items(); l.forEach((i, k) => { l[k] = this.coerce(i, args[0], node, "Each item in this list"); }); }
            if (x.t === "obj" && args.length === 2 && "__kv" in x.v && !x.v.__kv) x.v.__kv = args;
            return x;
          }
          if (t === "Number" && NUMERIC.has(x.t)) return x;
          if (x.t === "obj" && (x.v.__fn || this.isA(x, t))) return x;
          if (x.t === "obj" && (x.v.__cls === t || x.v.__alias?.includes(t) || t.endsWith("." + x.v.__cls))) return x;
          if (x.t === "obj") throw this.err(`${what} is ${an(t)}, but the value is ${an(x)}.`, node);
      }
      if (x.t === "null") throw this.err(node?.k === "lit" && node.t === "null" ? `${what} is ${an(t)}, which can't be null. Use 0 or another value, or make it ${an(BOX[t] || t)}.` : `NullPointerException: ${what} is ${an(t)}, but the value is null, so there's no ${t === "boolean" ? "true or false" : "number"} to use. Check for null first.`, node);
      throw this.err(`${what} is ${an(t)}, but the value is ${an(x)}${x.t === "String" && NUMERIC.has(t) ? ' (text in quotes). Remove the quotes for a number' : ""}.`, node);
    }
    /** Is this object a t? (its own class, a class it extends, or an interface) */
    isA(x, t) {
      t = t.replace(/<.*/, ""); if (t === "Object") return x.t !== "null"; if (x.t !== "obj") return normType(t) === x.t || (t === "Number" && NUMERIC.has(x.t));
      const v = x.v, c = v.__cls; if (c === t || v.__alias?.includes(t) || t.endsWith("." + c) || (v.__exc && catches(c, t))) return true;
      const up = (d) => !!d && [d.superName, ...d.interfaces].some((n) => { n = n?.replace(/<.*/, ""); return n && (n === t || up(this.decls.get(n))); });
      return up(v.__decl);
    }
    needBool(x, node, where) {
      if (x.t === "boolean") return x.v;
      const assignHint = node?.k === "assign" && node.op === "=" ? " You used = (which stores a value). To compare, use == ." : "";
      throw this.err(`${where} needs a true/false (boolean) value, but this is ${x.t === "int" || x.t === "double" ? "a number" : an(x)}.${assignHint}`, node);
    }

    /* ---- setup ---- */
    *init() {
      for (const f of [...this.p.fields.filter((x) => x.isStatic), ...this.p.fields.filter((x) => !x.isStatic)]) {
        if (f.k === "initblock") { yield* this.exec(f.body, new Scope(this.cls, true)); continue; }
        this.checkTypeName(f.type, f);
        if (this.cls.vars.has(f.name)) throw this.err(`There are two variables called ${f.name} in the class.`, f);
        const val = f.init ? this.coerce(yield* this.initValue(f.init, f.type, this.cls), f.type, f, f.name) : defaultFor(slotType(f.type));
        this.cls.vars.set(f.name, { type: f.type === "var" ? val.t : slotType(f.type), v: f.isFinal && !f.init ? null : val, final: f.isFinal, line: f.line });
      }
      const c = this.p.ctors?.find((x) => !x.params.length); if (c) yield* this.runMethod({ ...c, body: { ...c.body, body: c.body.body.filter((s) => s.e?.k !== "ctorcall") } }, [], this.cls, null, this.p.className);
      else if (this.p.ctors?.length) throw this.err("The robot starts your OpMode with no values, so its constructor can't have any in the ( ).", this.p.ctors[0]);
    }

    /* ---- your own classes ---- */
    superOf(d) { return d.superName ? this.decls.get(d.superName.replace(/<.*/, "")) || null : null; }
    /** Every method called name that d has, its own first, then those it gets from its parent and interfaces. */
    methodList(d, name) {
      const out = [], add = (c) => { if (!c) return; for (const m of c.methods.get(name) || []) if (!out.some((x) => sameParams(x.m, m) || (!m.body && x.m.params.length === m.params.length))) out.push({ m, d: c }); add(this.superOf(c)); for (const i of c.interfaces) add(this.decls.get(i.replace(/<.*/, ""))); }; add(d); return out;
    }
    methodNames(d) { const s = new Set(), add = (c) => { if (!c) return; for (const n of c.methods.keys()) s.add(n); add(this.superOf(c)); }; add(d); return [...s]; }
    /** Static variables are set up the first time a class is used, like in Java. */
    *classInit(d) {
      let st = this.cstate.get(d); if (!st) this.cstate.set(d, st = { ready: false, scope: null }); if (st.ready) return st; st.ready = true;
      const sup = this.superOf(d); st.scope = new Scope(sup ? (yield* this.classInit(sup)).scope : this.cls); st.scope.decl = d;
      if (st.values) {
        st.values.values.forEach((n, i) => { st.scope.vars.set(n, { type: d.className, v: st.all[i], final: true, line: st.values.line }); });
        for (const [i, x] of st.all.entries()) { const args = []; for (const a of st.values.args[i]) args.push(yield* this.ev(a, st.scope)); yield* this.build(x, d, args, st.scope, { line: st.values.line }); }
      }
      for (const f of d.fields) if (f.isStatic || d.isInterface) yield* this.initField(f, st.scope);
      return st;
    }
    *initField(f, sc) {
      if (f.k === "initblock") { yield* this.exec(f.body, new Scope(sc, true)); return; }
      this.checkTypeName(f.type, f); const val = f.init ? this.coerce(yield* this.initValue(f.init, f.type, sc), f.type, f, f.name) : defaultFor(slotType(f.type));
      sc.vars.set(f.name, { type: f.type === "var" ? val.t : slotType(f.type), v: f.isFinal && !f.init ? null : val, final: f.isFinal, line: f.line });
    }
    /** new Drive(left, right) */
    *instantiate(d, args, node, outer = null) {
      if (d.isAbstract) throw this.err(`${d.className} is ${d.isInterface ? "an interface" : "abstract"}, so Java can't make one directly. Make a class that ${d.isInterface ? "implements" : "extends"} it.`, node);
      const v = hostObj(d.className || d.superName, {}, { __inst: true, __decl: d, __str: () => d.className || d.superName }), x = V(v, "obj"), up = [];
      for (let c = d; c; c = this.superOf(c)) up.push(c);
      const todo = new Set(); const look = (c) => { for (const n of [...c.interfaces, c.superName].filter(Boolean)) { const i = this.decls.get(n.replace(/<.*/, "")); if (i) { for (const [name, l] of i.methods) for (const m of l) if (!m.body) todo.add(m); look(i); } } }; look(d);
      for (const m of todo) if (!this.methodList(d, m.name).some((y) => y.m.body && y.m.params.length === m.params.length)) throw this.err(`${v.__cls} doesn't have the method ${m.name} yet, but ${d.interfaces.length ? "its interface" : "the class it extends"} says it must.`, { line: d.line });
      yield* this.build(x, d, args, outer || (yield* this.classInit(d)).scope, node); return x;
    }
    *build(x, d, args, parent, node) { x.v.scope = new Scope(parent); x.v.scope.inst = x; x.v.scope.decl = d; for (let c = d; c; c = this.superOf(c)) for (const f of c.fields) if (!f.isStatic && f.name && !x.v.scope.vars.has(f.name)) x.v.scope.vars.set(f.name, { type: slotType(f.type), v: defaultFor(slotType(f.type)), line: f.line }); // everything starts at 0, false, or null
      if (++this.depth > 300) { this.depth = 0; throw this.err(`StackOverflowError: ${d.className} keeps creating itself and never stops.`, node); } yield* this.runCtor(x, d, args, node); this.depth--; }
    *runCtor(x, d, args, node) {
      const sup = this.superOf(d), name = d.className || "This class"; let m = null;
      if (d.ctors.length || (args.length && !(d.anon && sup))) m = this.pick(d.ctors.length ? d.ctors.map((c) => ({ m: c, d })) : [{ m: { params: [] }, d }], args, `new ${name}`, node).m;
      const root = new Scope(x.v.scope, true); root.mdecl = d; if (m) this.bind(m, args, root, node, name);
      const body = m?.body ? m.body.body : [], first = body[0]?.e?.k === "ctorcall" ? body[0].e : null, a = []; if (first) for (const e of first.args) a.push(yield* this.ev(e, root));
      if (first?.which === "this") yield* this.runCtor(x, d, a, first);
      else { if (sup) yield* this.runCtor(x, sup, d.anon ? args : a, first || node); for (const f of d.fields) if (!f.isStatic) yield* this.initField(f, x.v.scope); }
      if (!body.length) return; this.stack.push(`new ${name}`);
      for (const s of first ? body.slice(1) : body) { const r = yield* this.exec(s, root); if (r) break; }
      this.stack.pop();
    }
    /** Chooses the method that fits these values. list = [{ m, d }] */
    pick(list, args, name, node) {
      const n = args.length, fits = (m, exact) => m.params.every((p, i) => { if (exact) return normType(p.type) === args[i].t || (args[i].t === "obj" && args[i].v.__cls === p.type); try { this.coerce(args[i], p.type, node); return true; } catch { return false; } });
      const same = list.filter((x) => x.m.params.length === n && !(x.m.many && args[n - 1].t !== "array" && args[n - 1].t !== "null")); if (same.length === 1) return same[0];
      if (same.length) return same.find((x) => fits(x.m, true)) || same.find((x) => fits(x.m)) || same[0];
      const many = list.find((x) => x.m.many && n >= x.m.params.length - 1); if (many) return many;
      const k = list[0].m.params.length; throw this.err(`${name} needs ${k} value${k === 1 ? "" : "s"} in the ( ), but got ${n}.`, node);
    }
    /** Puts the values into the method's parameters. */
    bind(m, args, sc, node, name) {
      if (m.many) { const k = m.params.length - 1, last = args[k]; if (!(args.length === k + 1 && (last.t === "array" || last.t === "null"))) { const elem = m.params[k].type.slice(0, -2); args = [...args.slice(0, k), V({ elem: slotType(elem), items: args.slice(k).map((x) => this.coerce(x, elem, node, `Each value for ${m.params[k].name}`)) }, "array")]; } }
      m.params.forEach((p, i) => { this.checkTypeName(p.type, m); sc.vars.set(p.name, { type: slotType(p.type), v: this.coerce(args[i], p.type, node, `The parameter ${p.name} of ${name}`) }); });
    }
    /** Runs a lambda or a method reference. */
    *callFn(f, args, node) {
      if (f.run) return yield* f.run(args, node);
      if (f.params.length !== args.length) throw this.err(`This lambda takes ${f.params.length} value${f.params.length === 1 ? "" : "s"}, but it was given ${args.length}.`, node);
      const sc = new Scope(f.sc); f.params.forEach((p, i) => sc.vars.set(p, { type: args[i].t === "obj" ? args[i].v.__cls : args[i].t, v: args[i] }));
      yield TICK; if (f.body.k !== "block") return yield* this.ev(f.body, sc);
      const r = yield* this.exec(f.body, sc); return r?.ret || VOID;
    }
    /** A call with no dot: a method of this object, then of the class around it, then of the OpMode. */
    *callHere(name, args, node, sc) {
      for (let s = sc; s; s = s.parent) if (s.decl) { const l = this.methodList(s.decl, name).filter((x) => x.m.body); if (l.length) { const c = this.pick(l, args, name, node); return yield* this.runOn(s.inst, c, args, node); }
        const f = s.decl.isEnum && (/^values?(Of)?$/.test(name) ? own(this.globals[s.decl.className].v.__m, name) : /^(ordinal|name|compareTo)$/.test(name) && s.inst ? own(s.inst.v.__m, name) : null); if (f) return f(args, node?.line ?? this.curLine); } // inside an enum, values() and ordinal() need nothing in front
      return yield* this.call(name, args, node);
    }
    *runOn(inst, { m, d }, args, node) {
      const at = inst && !m.isStatic ? inst.v.scope : (yield* this.classInit(d)).scope;
      if (!inst && !m.isStatic) throw this.err(`${m.name} isn't static, so it needs an object. Make one first: ${d.className} x = new ${d.className}(...); then x.${m.name}(...).`, node);
      return yield* this.runMethod(m, args, at, d, node, m.name);
    }
    *initValue(init, type, sc) {
      if (init.k === "arrlit") return yield* this.arrayFrom(init, type, sc);
      return yield* this.ev(init, sc);
    }
    *arrayFrom(lit, type, sc) {
      if (!type.endsWith("[]")) throw this.err(`{ } lists can only be stored in an array, like ${type}[] values = {...};`, lit);
      const elem = type.slice(0, -2), items = [];
      for (const it of lit.items) items.push(this.coerce(it.k === "arrlit" ? yield* this.arrayFrom(it, elem, sc) : yield* this.ev(it, sc), elem, it, "Each item"));
      return V({ elem: slotType(elem), items }, "array");
    }
    hasMethod(name, n) { return (this.p.methods.get(name) || []).some((m) => n == null || m.params.length === n); }

    /** Runs a user method by name and returns its value (a generator; use yield*). */
    *call(name, args, node) {
      const list = this.p.methods.get(name);
      if (!list) {
        const b = own(this.host.builtins, name);
        if (b) { const r = b(args, node?.line ?? this.curLine, this); return r && typeof r.next === "function" ? yield* r : r ?? VOID; }
        const opts = [...this.p.methods.keys(), ...Object.keys(this.host.builtins || {})];
        throw this.err(`There's no method called ${name}.${didYouMean(name, opts)}`, node);
      }
      return yield* this.runMethod(this.pick(list.map((m) => ({ m })), args, name, node).m, args, this.cls, null, node, name);
    }
    *runMethod(m, args, parent, decl, node, name = m.name) {
      if (++this.depth > 300) { this.depth = 0; throw this.err(`StackOverflowError: ${name} keeps calling itself and never stops.`, node); }
      this.stack.push(decl?.className ? `${decl.className}.${name}` : name);
      const sc = new Scope(parent, true); sc.mdecl = decl; this.bind(m, args, sc, node, name);
      yield TICK;
      const r = yield* this.exec(m.body, sc);
      this.depth--; this.stack.pop();
      const rt = slotType(m.ret);
      if (rt === "void") { if (r && r.ret && r.ret.t !== "void") throw this.err(`${name} is void, so it can't return a value.`, r.node); return VOID; }
      if (!r || !r.ret) throw this.err(`${name} must return a ${rt}, but it can reach the end without a return statement.`, { line: m.body.line });
      if (r.ret.t === "void") throw this.err(`${name} must return a ${rt}. Add a value after return.`, r.node);
      return this.coerce(r.ret, rt, r.node, `${name}'s return value`);
    }

    /* ---- statements ---- */
    *exec(s, sc) {
      if (s.line) { this.curLine = s.line; this.curScope = sc; this.host.onLine?.(s.line); }
      if (s.k !== "block" && s.k !== "empty") yield { stmt: s.line };
      switch (s.k) {
        case "block": { const inner = new Scope(sc); for (const st of s.body) { const r = yield* this.exec(st, inner); if (r) return r; } return null; }
        case "empty": return null;
        case "decl": return yield* this.declare(s, sc);
        case "decls": for (const d of s.decls) yield* this.declare(d, sc); return null;
        case "expr": yield* this.ev(s.e, sc); return null;
        case "if": { if (this.needBool(yield* this.ev(s.c, sc), s.c, "An if")) return yield* this.exec(s.a, new Scope(sc)); return s.b ? yield* this.exec(s.b, new Scope(sc)) : null; }
        case "while":
          while (this.needBool(yield* this.ev(s.c, sc), s.c, "A while loop")) {
            yield TICK;
            const r = yield* this.exec(s.body, new Scope(sc));
            if (r === BREAK || (r?.brk && r.brk === s.label)) break; if (r === CONTINUE || (r?.cont && r.cont === s.label)) continue; if (r) return r;
          }
          return null;
        case "dowhile":
          do {
            yield TICK;
            const r = yield* this.exec(s.body, new Scope(sc));
            if (r === BREAK || (r?.brk && r.brk === s.label)) break; if (r === CONTINUE || (r?.cont && r.cont === s.label)) continue; if (r) return r;
          } while (this.needBool(yield* this.ev(s.c, sc), s.c, "A do-while loop"));
          return null;
        case "for": {
          const fs = new Scope(sc);
          for (const i of s.init) yield* (i.k === "decl" ? this.declare(i, fs) : this.exec(i, fs));
          while (!s.c || this.needBool(yield* this.ev(s.c, fs), s.c, "A for loop")) {
            yield TICK;
            const r = yield* this.exec(s.body, new Scope(fs));
            if (r === BREAK || (r?.brk && r.brk === s.label)) break; if (r && r !== CONTINUE && !(r.cont && r.cont === s.label)) return r;
            for (const u of s.upd) yield* this.ev(u, fs);
          }
          return null;
        }
        case "foreach": {
          const arr = yield* this.ev(s.arr, sc);
          if (arr.t === "null") throw this.err("NullPointerException: the list after the colon is null (it was never created).", s.arr);
          const all = itemsOf(arr); if (!all) throw this.err(`A for (item : list) loop needs an array or a list after the colon.${arr.v?.__kv !== undefined ? " For a map, use .keySet(), .values(), or .entrySet()." : ""}`, s.arr);
          for (const it of [...all]) {
            yield TICK;
            const fs = new Scope(sc); fs.vars.set(s.name, { type: slotType(s.type), v: this.coerce(it, s.type, s, s.name) });
            const r = yield* this.exec(s.body, fs);
            if (r === BREAK || (r?.brk && r.brk === s.label)) break; if (r && r !== CONTINUE && !(r.cont && r.cont === s.label)) return r;
          }
          return null;
        }
        case "try": {
          const depth = this.depth, n = this.stack.length; let r = null, err = null;
          try { r = yield* this.exec(s.body, sc); } catch (e) {
            const x = this.thrown(e); if (!x) throw e; // a mistake in the code itself, not something that went wrong while running
            this.depth = depth; this.stack.length = n; const c = s.catches.find((k) => k.types.some((t) => catches(x.v.__cls, t.replace(/.*\./, ""))));
            if (!c) err = e; else { const cs = new Scope(sc); cs.vars.set(c.name, { type: x.v.__cls, v: x }); try { r = yield* this.exec(c.body, cs); } catch (e2) { err = e2; } }
          }
          if (s.fin) { const f = yield* this.exec(s.fin, sc); if (f) return f; }
          if (err) throw err; return r;
        }
        case "throw": {
          const x = yield* this.ev(s.e, sc); if (x.t !== "obj" || !x.v.__exc) throw this.err("throw needs an exception, like throw new IllegalStateException(\"message\");", s.e);
          const e = this.err(x.v.__str(), s); e.java = x; throw e;
        }
        case "switch": return yield* this.switchOn(s, sc);
        case "return": return { ret: s.e ? yield* this.ev(s.e, sc) : VOID, node: s };
        case "break": return s.to ? { brk: s.to } : BREAK;
        case "continue": return s.to ? { cont: s.to } : CONTINUE;
      }
      throw this.err("This statement isn't supported.", s);
    }
    /** The Java exception behind an error, or null if it isn't one a real robot would throw. */
    thrown(e) {
      if (e?.java) return e.java; const m = e instanceof CodeError && /^([A-Z]\w*(?:Exception|Error)): ([^]*)$/.exec(e.message); if (m) return V(excObj(m[1], m[2]), "obj");
      return e instanceof CodeError && /^Unable to find a hardware device/.test(e.message) ? V(excObj("IllegalArgumentException", e.message), "obj") : null;
    }
    *switchOn(s, sc) {
      const x = yield* this.ev(s.e, sc), en = x.t === "obj" && x.v.__enum ? this.globals[x.v.__cls]?.v.__f : null;
      if (x.t === "null") throw this.err("NullPointerException: this switch's value is null. Give the variable a value first.", s.e);
      if (!en && !["int", "char", "String"].includes(x.t)) throw this.err(`switch works with whole numbers (int), text, and enums, but this is a ${x.t === "obj" ? x.v.__cls : prettyType(x.t)}. Use if / else if instead.`, s.e);
      let from = -1, other = -1; const seen = new Set();
      for (const [i, c] of s.cases.entries()) for (const l of c.labels) {
        if (l.k === "default") { other = i; continue; }
        let v;
        if (en) {
          v = l.e.k === "name" ? own(en, l.e.name) : null;
          if (!v) throw this.err(`${x.v.__cls} doesn't have a value called ${l.e.name || "that"}.${l.e.name ? didYouMean(l.e.name, Object.keys(en)) : ""}`, l);
        } else {
          if (l.e.k === "name" && !sc.find(l.e.name)?.final && !(l.e.name in this.globals)) throw this.err(sc.find(l.e.name) ? `A case needs a fixed value, but ${l.e.name} is a variable that can change. Use a number, or make it static final.` : `Java can't find ${l.e.name}. A case needs a fixed value, like case 1:`, l);
          v = yield* this.ev(l.e, sc);
          if (v.t === "String" ? x.t !== "String" : x.t === "String" || !["int", "char"].includes(v.t)) throw this.err(`This case is ${an(v)}, but the switch is on ${an(x)}.`, l);
        }
        const key = en ? l.e.name : v.t === "String" ? v.v : numOf(v); if (seen.has(key)) throw this.err(`There are two cases for ${en ? key : toStr(v)}.`, l); seen.add(key);
        if (from < 0 && (en ? v.v === x.v : v.t === "String" ? v.v === x.v : numOf(v) === numOf(x))) from = i;
      }
      if (from < 0) from = other; if (from < 0) return null;
      const inner = new Scope(sc);
      for (const c of s.cases.slice(from)) for (const st of c.body) { const r = yield* this.exec(st, inner); if (r === BREAK) return null; if (r) return r; }
      return null;
    }
    *declare(d, sc) {
      this.checkTypeName(d.type, d);
      if (sc.findLocal(d.name)) throw this.err(`A variable called ${d.name} already exists here. Use a different name, or drop the type to change the existing one: ${d.name} = ...;`, d);
      let val = null;
      if (d.init) val = this.coerce(yield* this.initValue(d.init, d.type, sc), d.type, d.init, d.name);
      else if (d.type === "var") throw this.err("var needs a starting value, like var x = 5;", d);
      sc.vars.set(d.name, { type: d.type === "var" ? val.t : slotType(d.type), v: val, line: d.line });
      return null;
    }

    /* ---- expressions ---- */
    lookup(name, sc, node) {
      const local = sc.find(name);
      if (local) { if (!local.v) throw this.err(`${name} doesn't have a value yet. Give it one when you create it, like double ${name} = 0;`, node); return local.v; }
      if (own(this.globals, name)) return this.globals[name];
      const opts = [...sc.names(), ...Object.keys(this.globals)];
      const s = suggest(name, opts);
      if (addOn(name)) throw this.err(addOn(name), node);
      throw this.err(`Java can't find a variable called ${name}.${s ? ` Did you mean ${s}?` : " Make sure it's spelled the same everywhere and was created before this line."}`, node);
    }
    *ev(e, sc) {
      switch (e.k) {
        case "lit": return V(e.v, e.t);
        case "name": { const x = this.lookup(e.name, sc, e); if (x.v?.__static) yield* this.classInit(x.v.__static); return x; }
        case "this": return sc.self() || this.main;
        case "lambda": return V({ __cls: "lambda", __fn: { params: e.params, body: e.body, sc }, __str: () => "lambda" }, "obj");
        case "mref": {
          const it = this, o = e.name === "new" ? null : yield* this.ev(e.obj, sc);
          return V({ __cls: "lambda", __str: () => "lambda", __fn: { *run(args, node) {
            if (!o) return yield* it.make(e.obj.name || "", args, node || e);
            const byArg = (o.v?.__static && !it.methodList(o.v.__static, e.name).some((x) => x.m.isStatic)) || (o.v === stringLib && !own(stringLib.__m, e.name)); // Drive::stop on a list of Drives
            return byArg ? yield* it.invoke(args[0], e.name, args.slice(1), node || e) : yield* it.invoke(o, e.name, args, node || e);
          } } }, "obj");
        }
        case "instanceof": { this.checkTypeName(e.type, e); const x = yield* this.ev(e.e, sc); return V(x.t !== "null" && this.isA(x, e.type), "boolean"); }
        case "ctorcall": throw this.err(`${e.which}( ) can only be the first line of a constructor.`, e);
        case "supercall": {
          const args = []; for (const a of e.args) args.push(yield* this.ev(a, sc)); let d = null; for (let s = sc; s && !d; s = s.parent) d = s.mdecl;
          const sup = d && this.superOf(d), l = sup ? this.methodList(sup, e.name).filter((x) => x.m.body) : []; if (l.length) return yield* this.runOn(sc.self(), this.pick(l, args, e.name, e), args, e);
          throw this.err(d ? `The class ${d.className} extends has no method called ${e.name}.` : "super isn't needed here. Call the method by its name.", e);
        }
        case "member": return yield* this.member(e, sc);
        case "index": { const [arr, i] = yield* this.indexOf(e, sc); return arr.v.items[i]; }
        case "call": return yield* this.callExpr(e, sc);
        case "unary": {
          const x = yield* this.ev(e.e, sc);
          if (e.op === "!") return V(!this.needBool(x, e.e, "The ! (not) operator"), "boolean");
          if (!NUMERIC.has(x.t)) throw this.err(`${e.op} only works on numbers, not on ${an(x)}.`, e);
          if (e.op === "~") { if (x.t === "double") throw this.err("~ only works on whole numbers.", e); return V(x.t === "long" ? -x.v - 1 : ~numOf(x), x.t === "long" ? "long" : "int"); }
          const t = x.t === "char" ? "int" : x.t; return V(e.op === "-" ? (t === "int" ? toInt32(-numOf(x)) : -numOf(x)) : numOf(x), t);
        }
        case "bin": { let l = yield* this.ev(e.l, sc), r = yield* this.ev(e.r, sc); if (e.op === "+" && (l.t === "String") !== (r.t === "String")) { l = yield* this.text(l, e); r = yield* this.text(r, e); } return this.binop(e.op, l, r, e); }
        case "logic": {
          const l = this.needBool(yield* this.ev(e.l, sc), e.l, `The ${e.op} operator`);
          if (e.op === "&&" ? !l : l) return V(l, "boolean");
          return V(this.needBool(yield* this.ev(e.r, sc), e.r, `The ${e.op} operator`), "boolean");
        }
        case "cond": {
          const c = this.needBool(yield* this.ev(e.c, sc), e.c, "The ? : operator");
          const a = c ? yield* this.ev(e.a, sc) : yield* this.ev(e.b, sc);
          return a;
        }
        case "cast": {
          const x = yield* this.ev(e.e, sc), t = normType(e.type);
          if (t === "String") { if (x.t === "String" || x.t === "null") return x; throw this.err("Use String.valueOf(x) or \"\" + x to turn a value into text.", e); }
          if (t === "boolean") { if (x.t === "boolean") return x; throw this.err("Numbers can't be cast to boolean in Java. Compare instead, like x != 0.", e); }
          if (!NUMERIC.has(t)) {
            this.checkTypeName(e.type, e); if (x.t === "null" || (x.t === "obj" && x.v.__fn) || this.isA(x, t)) return t.includes("<") ? this.coerce(x, t, e) : x;
            throw this.err(x.t === "obj" ? `ClassCastException: a ${x.v.__cls} can't be cast to ${t}.` : `${An(x)} can't be cast to ${t}.`, e);
          }
          if (!NUMERIC.has(x.t)) throw this.err(`${An(x)} can't be cast to ${t}.`, e);
          const n = numOf(x);
          if (t === "int") return V(x.t !== "double" ? toInt32(n) : toInt(n), "int");
          if (t === "long") return V(Number.isNaN(n) ? 0 : Math.trunc(Math.max(-9223372036854775807, Math.min(9223372036854775807, n))), "long");
          if (t === "char") return V(String.fromCharCode(n), "char");
          return V(n, "double");
        }
        case "assign": return yield* this.assign(e, sc);
        case "update": {
          const target = yield* this.pin(e.target, sc), cur = yield* this.ev(target, sc);
          if (!NUMERIC.has(cur.t)) throw this.err(`${e.op} only works on number variables.`, e);
          const by = e.op === "++" ? 1 : -1, nv = V(cur.t === "int" ? toInt32(cur.v + by) : cur.t === "char" ? String.fromCharCode(numOf(cur) + by) : cur.v + by, cur.t);
          yield* this.store(target, nv, sc, e, true);
          return e.prefix ? nv : cur;
        }
        case "new": {
          const n = e.type;
          if (n === "String") { const a = []; for (const x of e.args) a.push(yield* this.ev(x, sc)); return V(a.length ? toStr(a[0]) : "", "String"); }
          const a = []; for (const x of e.args) a.push(yield* this.ev(x, sc));
          return yield* this.make(n, a, e, e.body ? sc : null);
        }
        case "newarr": {
          const elem = e.type.slice(0, -2);
          this.checkTypeName(elem, e);
          if (e.init) return yield* this.arrayFrom(e.init, e.type, sc);
          const sizes = []; let total = 1;
          for (const s of e.sizes) {
            const size = yield* this.ev(s, sc); if (!isIntish(size.t)) throw this.err("An array size must be a whole number (int).", s);
            const n = numOf(size); if (n < 0) throw this.err(`NegativeArraySizeException: an array can't have ${n} items.`, s);
            total *= Math.max(1, n); if (total > 100000) throw this.err("That array is too big for the Code Lab (over 100,000 items).", s); sizes.push(n);
          }
          const fill = (el, i) => V({ elem: slotType(el), items: Array.from({ length: sizes[i] }, () => (i + 1 < sizes.length ? fill(el.slice(0, -2), i + 1) : defaultFor(slotType(el)))) }, "array");
          return fill(elem, 0);
        }
      }
      throw this.err("This expression isn't supported.", e);
    }
    /** new Something(...): your own class, then Java's, then the robot's. */
    *make(n, a, e, sc = null) {
      const base = n.replace(/<.*/, ""), d = this.decls.get(base) || this.decls.get(base.split(".").pop());
      if (d?.isEnum) throw this.err(`${d.className} is an enum, so you pick one of its values instead of using new, like ${d.className}.${Object.keys(this.globals[d.className].v.__f)[0] || "VALUE"}.`, e);
      if (e.body) { const c = d ? { ...e.body, superName: d.isInterface ? null : base, interfaces: d.isInterface ? [base] : [] } : { ...e.body, superName: null, interfaces: [base] }; c.className = ""; if (!d) this.checkTypeName(base, e); return yield* this.instantiate(c, a, e, sc); }
      if (d) return yield* this.instantiate(d, a, e);
      const r = construct(n, a, e.line) || this.host.construct?.(base, a, e.line, this); if (r) return r;
      if (base === "Thread") throw this.err("The Code Lab runs one thing at a time, so it can't start a Thread. Most robots don't need one: put the work in your main loop with an ElapsedTime timer.", e);
      throw this.err(this.host.construct ? `The Code Lab can't create a ${base}.${didYouMean(base, [...this.decls.keys(), ...(this.host.constructible || [])])}` : `new ${base}(...) isn't available here.`, e);
    }
    /** Your class's own toString(), when it's joined to text or shown on telemetry. */
    *text(x, e) { return x.t === "obj" && x.v.__inst && this.methodList(x.v.__decl, "toString").some((y) => y.m.body && !y.m.params.length) ? yield* this.invoke(x, "toString", [], e) : x; }
    /** A variable inside one of your objects or classes. */
    *slotOf(o, name, e) {
      if (o.v.__inst) for (let s = o.v.scope; s && s !== this.cls; s = s.parent) { if (s.vars.has(name)) return s.vars.get(name); if (o.v.__decl.anon && s.parent !== this.cls && !s.parent?.decl) break; }
      if (o.v.__static) for (let s = (yield* this.classInit(o.v.__static)).scope; s && s !== this.cls; s = s.parent) if (s.vars.has(name)) return s.vars.get(name);
      return null;
    }
    /** Works out a[i] once, so a[i++] += 1 only counts i up one time. */
    *pin(target, sc) { return target.k === "index" ? { k: "index", line: target.line, pinned: yield* this.indexOf(target, sc) } : target; }
    *indexOf(e, sc) {
      if (e.pinned) return e.pinned;
      const arr = yield* this.ev(e.obj, sc);
      if (arr.t === "null") throw this.err("NullPointerException: this array is null (it was never created).", e);
      if (arr.t !== "array") throw this.err(`[ ] only works on arrays, not on ${an(arr)}.`, e);
      const i = yield* this.ev(e.idx, sc);
      if (!isIntish(i.t)) throw this.err(`An array index must be a whole number, but this is ${an(i)}. Use (int) if needed.`, e.idx);
      const n = numOf(i);
      if (n < 0 || n >= arr.v.items.length) throw this.err(`ArrayIndexOutOfBoundsException: index ${n}, but this array has ${arr.v.items.length} item${arr.v.items.length === 1 ? "" : "s"} (index 0 to ${arr.v.items.length - 1}).`, e);
      return [arr, n];
    }
    *member(e, sc) {
      // Qualified names like DcMotor.Direction.REVERSE resolve through host objects
      const o = yield* this.ev(e.obj, sc);
      if (o.t === "array") { if (e.name === "length") return V(o.v.items.length, "int"); throw this.err(`Arrays only have .length (no ( )), not .${e.name}.`, e); }
      if (o.t === "String" && e.name === "length") throw this.err("For text (Strings), length is a method: write .length() with parentheses.", e);
      if (o.t === "null") throw this.err(`NullPointerException: can't read .${e.name} because the value is null.`, e);
      if (o.t !== "obj") throw this.err(`${An(o)} doesn't have a field called ${e.name}.`, e);
      if (e.name === "this") return o.v.__this ? this.main : sc.self() || this.main;
      if (o.v.__this) return this.lookup(e.name, this.cls, e);
      if (o.v.__inst || o.v.__static) {
        const s = yield* this.slotOf(o, e.name, e); if (s) { if (!s.v) throw this.err(`${e.name} doesn't have a value yet. Set it in the constructor.`, e); return s.v; }
        const d = o.v.__decl || o.v.__static; if (o.v.__static && this.decls.has(e.name)) return this.globals[e.name]; // Lift.State
        if (o.v.__static && own(this.globals, e.name)?.v.__cls === `enum ${e.name}`) return this.globals[e.name];
        if (!own(o.v.__f, e.name)) throw this.err(this.methodList(d, e.name).length ? `${e.name} is a method, so it needs parentheses: ${e.name}(...).` : o.v.__static && d.fields.some((x) => x.name === e.name) ? `${e.name} isn't static, so it needs an object. Make one first with new ${d.className}(...).` : `${d.className || "This object"} doesn't have anything called ${e.name}.${didYouMean(e.name, [...(o.v.scope?.vars.keys() || []), ...d.fields.map((x) => x.name), ...this.methodNames(d), ...Object.keys(o.v.__f)].filter(Boolean))}`, e);
      }
      const f = o.v.__f;
      if (own(f, e.name)) { const r = f[e.name]; return typeof r === "function" ? r() : r; }
      if (own(o.v.__m, e.name)) throw this.err(`${e.name} is a method, so it needs parentheses: ${e.name}(...).`, e);
      throw this.err(`${o.v.__cls} doesn't have anything called ${e.name}.${didYouMean(e.name, [...Object.keys(f || {}), ...Object.keys(o.v.__m || {})])}`, e);
    }
    *callExpr(e, sc) {
      const args = [];
      if (!e.obj) {
        for (const a of e.args) args.push(yield* this.ev(a, sc));
        return yield* this.callHere(e.name, args, e, sc);
      }
      const o = yield* this.ev(e.obj, sc);
      for (const a of e.args) args.push(yield* this.ev(a, sc));
      return yield* this.invoke(o, e.name, args, e);
    }
    /** o.name(args) */
    *invoke(o, name, args, node) {
      const e = { name, line: node?.line ?? this.curLine, col: node?.col };
      if (o.t === "String") {
        const fn = STRING_METHODS[e.name];
        if (!fn) throw this.err(`Text (String) doesn't have a method called ${e.name}.${didYouMean(e.name, Object.keys(STRING_METHODS))}`, e);
        if (e.name !== "toString" || args.length) checkArgs("", e.name, args.length, e.line); return fn(o.v, args, e.line);
      }
      if (o.t === "null") throw this.err(`NullPointerException: can't call ${e.name}() because the value is null. Was the variable given a value (for example with hardwareMap.get)?`, e);
      if (NUMERIC.has(o.t) && !args.length && /^(int|double|long)Value$/.test(e.name)) return V(e.name === "doubleValue" ? numOf(o) : o.t === "double" ? toInt(o.v) : numOf(o), e.name.replace("Value", ""));
      if (["int", "long", "double", "boolean", "char"].includes(o.t)) { // Integer, Double... have a few methods of their own
        if (e.name === "equals" && args.length === 1) return V(args[0].t === o.t && args[0].v === o.v, "boolean");
        if (e.name === "toString" && !args.length) return V(toStr(o), "String");
        if (e.name === "compareTo" && args.length === 1 && NUMERIC.has(o.t) && NUMERIC.has(args[0].t)) return V(Math.sign(numOf(o) - numOf(args[0])), "int");
        if (e.name === "booleanValue" && o.t === "boolean" || e.name === "charValue" && o.t === "char") return o;
      }
      if (o.t === "array" && e.name === "clone") return V({ ...o.v, items: [...o.v.items] }, "array");
      if (o.t !== "obj") throw this.err(`${An(o)} doesn't have methods like ${e.name}().`, e);
      if (o.v.__fn && !(o.v.__cls === "Comparator" && own(o.v.__m, e.name) && e.name !== "compare")) return yield* this.callFn(o.v.__fn, args, e);
      if (o.v.__this) return yield* this.call(e.name, args, e);
      if (o.v.__inst || o.v.__static) {
        const d = o.v.__decl || o.v.__static, l = this.methodList(d, e.name).filter((x) => x.m.body);
        if (l.length) return yield* this.runOn(o.v.__inst ? o : null, this.pick(l, args, e.name, e), args, e);
        if (o.v.__inst && !own(o.v.__m, e.name)) {
          if (e.name === "equals" && args.length === 1) return V(args[0].v === o.v, "boolean"); if (e.name === "toString" && !args.length) return V(o.v.__str(), "String"); if (e.name === "hashCode" && !args.length) return V(1, "int");
        }
        if (!own(o.v.__m, e.name)) throw this.err((yield* this.slotOf(o, e.name, e)) ? `${e.name} is a value, not a method. Remove the ( ).` : `${d.className || "This object"} doesn't have a method called ${e.name}.${didYouMean(e.name, this.methodNames(d))}`, e);
      }
      if (o.v.__cls === "Telemetry" || o.v === stringLib) for (let i = 0; i < args.length; i++) args[i] = yield* this.text(args[i], e);
      const fn = own(o.v.__m, e.name);
      if (!fn) {
        if (e.name === "toString" && !args.length) return V(toStr(o), "String"); if (e.name === "equals" && args.length === 1) return V(args[0].v === o.v, "boolean"); // every Java object has these
        const opts = [...Object.keys(o.v.__m || {}), ...Object.keys(o.v.__f || {})];
        if (own(o.v.__f, e.name)) throw this.err(`${e.name} is a value, not a method. Remove the ( ).`, e);
        throw this.err(own(NOT_HERE, e.name) || `${o.v.__cls} doesn't have a method called ${e.name}.${didYouMean(e.name, opts)}`, e);
      }
      if (LIBS.has(o.v.__cls)) checkArgs(`${o.v.__cls}.`, e.name, args.length, e.line);
      const r = fn(args, e.line, e.name, this);
      return r && typeof r.next === "function" ? yield* r : r ?? VOID;
    }
    binop(op, a, b, e) {
      if (op === "+" && (a.t === "String" || b.t === "String")) return V(toStr(a) + toStr(b), "String");
      if (op === "==" || op === "!=") {
        let eq;
        if (NUMERIC.has(a.t) && NUMERIC.has(b.t)) eq = numOf(a) === numOf(b);
        else if (a.t === "boolean" && b.t === "boolean") eq = a.v === b.v;
        else if (a.t === "String" && b.t === "String") eq = a.v === b.v;
        else if (a.t === "null" || b.t === "null") eq = a.v === b.v;
        else if ((a.t === "obj" && b.t === "obj") || (a.t === "array" && b.t === "array")) eq = a.v === b.v;
        else throw this.err(`Can't compare ${an(a)} with ${an(b)} using ${op}.`, e);
        return V(op === "==" ? eq : !eq, "boolean");
      }
      if ((op === "&" || op === "|" || op === "^") && a.t === "boolean" && b.t === "boolean") return V(op === "&" ? a.v && b.v : op === "|" ? a.v || b.v : a.v !== b.v, "boolean");
      if (!NUMERIC.has(a.t) || !NUMERIC.has(b.t)) {
        const bad = NUMERIC.has(a.t) ? b : a;
        if (bad.t === "null") throw this.err(`NullPointerException: ${op} needs numbers on both sides, but one side is null. Check for null first.`, e);
        throw this.err(`${op} needs numbers on both sides, but one side is ${bad.t === "boolean" ? "a true/false value" : an(bad)}.${op === "+" ? "" : ""}`, e);
      }
      const x = numOf(a), y = numOf(b);
      if (["<", ">", "<=", ">="].includes(op)) return V(op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y, "boolean");
      const t = a.t === "double" || b.t === "double" ? "double" : a.t === "long" || b.t === "long" ? "long" : "int";
      if (["&", "|", "^", "<<", ">>", ">>>"].includes(op)) {
        if (t === "double") throw this.err(`${op} only works on whole numbers${op === "&" || op === "|" ? `. To join two conditions, use ${op}${op}` : ""}.`, e);
        const shift = op.length > 1, wide = shift ? a.t === "long" : t === "long";
        if (!wide) return V(op === "&" ? x & y : op === "|" ? x | y : op === "^" ? x ^ y : op === "<<" ? x << y : op === ">>" ? x >> y : (x >>> y) | 0, "int");
        const p = BigInt(Math.trunc(x)), q = BigInt(Math.trunc(y)), k = q & 63n; return V(Number(BigInt.asIntN(64, op === "&" ? p & q : op === "|" ? p | q : op === "^" ? p ^ q : op === "<<" ? p << k : op === ">>" ? p >> k : BigInt.asUintN(64, p) >> k)), "long");
      }
      if (t === "double") return V(op === "+" ? x + y : op === "-" ? x - y : op === "*" ? x * y : op === "/" ? x / y : x % y, "double");
      if ((op === "/" || op === "%") && y === 0) throw this.err("ArithmeticException: / by zero. Whole numbers (ints) can't be divided by zero.", e);
      let r = op === "+" ? x + y : op === "-" ? x - y : op === "*" ? (t === "int" ? Math.imul(x, y) : x * y) : op === "/" ? Math.trunc(x / y) : x % y;
      if (t === "int") r = toInt32(r);
      return V(r, t);
    }
    *assign(e, sc) {
      const target = yield* this.pin(e.target, sc);
      if (e.op !== "=") {
        const cur = yield* this.ev(target, sc);
        let val = yield* this.ev(e.value, sc);
        if (cur.t === "String") val = yield* this.text(val, e);
        const res = this.binop(e.op.slice(0, -1), cur, val, e);
        // compound assignment casts back to the variable's type (Java: x += 0.5 on an int compiles)
        val = cur.t === "String" ? res : cur.t === "int" ? V(res.t === "double" ? toInt(numOf(res)) : toInt32(numOf(res)), "int") : cur.t === "char" ? V(String.fromCharCode(Math.trunc(numOf(res))), "char") : cur.t === "long" ? V(Math.trunc(numOf(res)), "long") : res.t === "boolean" ? res : V(numOf(res), cur.t);
        return yield* this.store(target, val, sc, e, true);
      }
      return yield* this.store(target, yield* this.ev(e.value, sc), sc, e, false);
    }
    *store(target, val, sc, e, already) {
      if (target.k === "name") {
        const slot = sc.find(target.name);
        if (!slot) {
          if (target.name in this.globals) throw this.err(`${target.name} is part of the robot and can't be replaced.`, target);
          throw this.err(`Java can't find a variable called ${target.name}.${didYouMean(target.name, sc.names())} To create a new one, put its type first: double ${target.name} = ...;`, target);
        }
        if (slot.final && slot.v) throw this.err(`${target.name} is final (a constant), so it can't be changed.`, target);
        slot.v = already && slot.type === val.t ? val : this.coerce(val, slot.type, e, target.name);
        return slot.v;
      }
      if (target.k === "index") {
        const [arr, i] = yield* this.indexOf(target, sc);
        arr.v.items[i] = this.coerce(val, arr.v.elem, e, "This array item");
        return arr.v.items[i];
      }
      if (target.k === "member") {
        const o = yield* this.ev(target.obj, sc);
        if (o.t === "obj" && o.v.__this) return yield* this.store({ k: "name", name: target.name, line: target.line }, val, this.cls, e, already);
        if (o.t === "obj" && (o.v.__inst || o.v.__static)) {
          const slot = yield* this.slotOf(o, target.name, target); if (!slot) throw this.err(`${o.v.__cls} doesn't have a variable called ${target.name}.${didYouMean(target.name, [...(o.v.scope?.vars.keys() || [])])}`, target);
          if (slot.final && slot.v) throw this.err(`${target.name} is final (a constant), so it can't be changed.`, target);
          slot.v = already && slot.type === val.t ? val : this.coerce(val, slot.type, e, target.name); return slot.v;
        }
        if (o.t === "null") throw this.err(`NullPointerException: can't set .${target.name} because the value is null.`, target);
        if (o.t === "obj" && o.v.__set && target.name in (o.v.__f || {})) { o.v.__set(target.name, val); return val; }
        throw this.err(`${target.name} can't be changed directly.`, target);
      }
      throw this.err("This can't be assigned to.", target);
    }
  }

  /* ------------------------------------------------------------------ Checking before the run */
  /**
   * Reads every line the way Java's compiler does, so a mistake inside an if that doesn't happen to run is still found.
   * It only speaks up when it's sure: a type it can't work out is left for the run itself. Throws the first mistake.
   */
  const SAMPLE = { int: V(1, "int"), long: V(1, "long"), double: V(1.5, "double"), boolean: V(true, "boolean"), char: V("a", "char"), String: V("a", "String") }, NULL = V(null, "null");
  const GIVES = { int: "getCurrentPosition getTargetPosition red green blue alpha argb length indexOf lastIndexOf compareTo compareToIgnoreCase ordinal size", double: "getPower getVelocity getPosition getDistance getCurrent seconds milliseconds time getYaw getPitch getRoll getVoltage", boolean: "isBusy isPressed getState equals equalsIgnoreCase contains startsWith endsWith isEmpty containsKey", String: "substring toUpperCase toLowerCase trim replace concat name toString" };
  const RET = Object.fromEntries(Object.entries(GIVES).flatMap(([t, l]) => l.split(" ").map((n) => [n, t])));
  const DOUBLE_MATH = new Set("sqrt cbrt rint sin cos tan asin acos atan atan2 toRadians toDegrees hypot pow exp log log10 random floor ceil signum".split(" "));
  function check(it) {
    const errs = [], p = it.p, decls = [...it.decls.values()], members = it.host.members || {}, builtins = it.host.builtins || {};
    const bad = (msg, node) => { errs.push(msg instanceof CodeError ? msg : new CodeError(msg, node?.line, node?.col)); return null; };
    const attempt = (fn) => { try { return fn(); } catch (e) { if (!(e instanceof CodeError)) throw e; if (!e.line) e.line = it.curLine; errs.push(e); return null; } };
    const known = (t) => (typeof t === "string" ? SAMPLE[normType(t)] : null), str = (t) => (typeof t === "string" ? t : null), declOf = (t) => (typeof t === "string" ? it.decls.get(t.replace(/<.*/, "")) : null);
    const typeOk = (t, node) => { if (t && t !== "void" && t !== "var") attempt(() => it.checkTypeName(t, node)); };
    const env = (parent, more = {}) => ({ vars: new Map(), parent, ...more });
    const find = (name, sc) => { for (let s = sc; s; s = s.parent) if (s.vars.has(name)) return s.vars.get(name); return null; };
    const names = (sc) => { const n = []; for (let s = sc; s; s = s.parent) n.push(...s.vars.keys()); return n; };
    const elsewhere = new Set(decls.flatMap((d) => [...d.fields.map((f) => f.name), ...d.methods.keys()]));
    const wrap = (v) => (v.t !== "obj" ? v.t : v.v.__this ? { main: true } : v.v.__static ? { cls: v.v.__static, v } : { host: v });
    /** Would this value be allowed in a variable of type to? */
    const fit = (t, to, node, what) => {
      if (!to || to === "var") return;
      if (t === "null") { if (SAMPLE[normType(to)] && !(to in BOXED) && normType(to) !== "String") attempt(() => it.coerce(NULL, to, node, what)); return; }
      const s = known(t); if (s) attempt(() => it.coerce(s, to, node, what));
      else if (t === "void") bad(`${what} needs a value, but this method is void, so it doesn't give one back.`, node);
    };
    const needBool = (t, node, where) => { const s = known(t); if (s) attempt(() => it.needBool(s, node, where)); };

    const missing = (name, sc, node) => { if (addOn(name)) return bad(addOn(name), node); const s = suggest(name, [...names(sc), ...Object.keys(it.globals)]); return bad(`Java can't find a variable called ${name}.${s ? ` Did you mean ${s}?` : " Make sure it's spelled the same everywhere and was created before this line."}`, node); };
    const nameType = (name, sc, node) => {
      const v = find(name, sc); if (v) return v.type; if (own(it.globals, name)) return wrap(it.globals[name]);
      return elsewhere.has(name) && inClass(sc) ? null : missing(name, sc, node);
    };
    const inClass = (sc) => { for (let s = sc; s; s = s.parent) if (s.decl) return s.decl; return null; };
    const chain = (d) => { const out = []; const add = (c) => { if (!c || out.includes(c)) return; out.push(c); add(it.superOf(c)); for (const i of c.interfaces) add(it.decls.get(i.replace(/<.*/, ""))); }; add(d); return out; };
    const fieldOf = (d, name) => { for (const c of chain(d)) for (const f of c.fields) if (f.name === name) return f; return null; };
    const fromLibrary = (d) => chain(d).some((c) => [...c.interfaces, c.superName].some((n) => n && !it.decls.has(n.replace(/<.*/, ""))));

    /** Checks the values given to one of your own methods, and says what it gives back. list = [{ m, d }] */
    const callOwn = (list, args, name, node) => {
      if (list.some((x) => x.m.many)) return list.length === 1 ? list[0].m.ret : null;
      const same = list.filter((x) => x.m.params.length === args.length);
      if (!same.length) { attempt(() => it.pick(list, args.map(() => NULL), name, node)); return list[0].m.ret; }
      if (same.length === 1) same[0].m.params.forEach((q, i) => fit(args[i], q.type, node.args?.[i]?.t === "null" ? node.args[i] : node, `The parameter ${q.name} of ${name}`));
      return same.every((x) => x.m.ret === same[0].m.ret) ? same[0].m.ret : null;
    };
    const callHere = (e, args, sc) => {
      for (let s = sc; s; s = s.parent) if (s.decl) { const l = it.methodList(s.decl, e.name); if (l.length) return callOwn(l, args, e.name, e); if (s.decl.isEnum && /^(values|valueOf|ordinal|name|compareTo)$/.test(e.name)) return e.name === "values" ? `${s.decl.className}[]` : e.name === "valueOf" ? s.decl.className : e.name === "name" ? "String" : "int"; }
      return callMain(e, args, sc);
    };
    const callMain = (e, args, sc) => {
      const l = p.methods.get(e.name); if (l) return callOwn([].concat(l).map((m) => ({ m })), args, e.name, e);
      if (own(builtins, e.name)) { if (e.name === "sleep" && args.length === 1 && args[0] === "double" && !it.host.iterative?.()) bad("sleep needs a whole number of milliseconds (a long), but this is a double. Use sleep(500) or sleep((long) ms).", e); return { getRuntime: "double", sleep: "void", waitForStart: "void", idle: "void" }[e.name] || (/^(is|opMode)/.test(e.name) ? "boolean" : null); }
      if (inClass(sc) && (elsewhere.has(e.name) || fromLibrary(inClass(sc)))) return null;
      attempt(() => it.call(e.name, args.map(() => NULL), e).next()); return null;
    };
    const OBJECT = new Set(["equals", "toString", "hashCode", "getClass", "name", "ordinal", "compareTo", "values", "valueOf"]);
    const callOn = (o, e, args, sc) => {
      const n = e.name;
      if (!o) return null; if (o.main) return callMain(e, args, sc);
      const d = o.cls || declOf(o);
      if (d) {
        const l = it.methodList(d, n);
        if (l.length) { if (o.cls && !o.v.v.__f?.[n] && !l.some((x) => x.m.isStatic)) return bad(`${n} isn't static, so it needs an object. Make one first: ${d.className} x = new ${d.className}(...); then x.${n}(...).`, e); return callOwn(l, args, n, e); }
        if (OBJECT.has(n) || fromLibrary(d) || (o.cls && own(o.v.v.__m, n))) return n === "values" ? `${d.className}[]` : n === "valueOf" ? d.className : RET[n] || null;
        return bad(fieldOf(d, n) ? `${n} is a value, not a method. Remove the ( ).` : `${d.className || "This object"} doesn't have a method called ${n}.${didYouMean(n, it.methodNames(d))}`, e);
      }
      if (o.host) {
        const v = o.host.v; if (v.__fn) return null;
        if (!own(v.__m, n)) { if (OBJECT.has(n)) return RET[n] || null; return bad(own(NOT_HERE, n) || (own(v.__f, n) ? `${n} is a value, not a method. Remove the ( ).` : `${v.__cls} doesn't have a method called ${n}.${didYouMean(n, [...Object.keys(v.__m || {}), ...Object.keys(v.__f || {})])}`), e); }
        if (LIBS.has(v.__cls)) attempt(() => checkArgs(`${v.__cls}.`, n, args.length, e.line));
        if (v === mathLib) return DOUBLE_MATH.has(n) ? "double" : n === "round" && args[0] === "double" ? "long" : /^(abs|max|min)$/.test(n) && args.every((t) => NUMERIC.has(str(t))) ? (args.includes("double") ? "double" : args.includes("long") ? "long" : "int") : null;
        const cls = v.__cls === "HardwareMap" && (n === "get" || n === "tryGet") ? args[0]?.host?.v.__classOf : v.__cls === "DeviceMapping" ? null : null; return cls || (v.__cls === "Gamepad" && /Was(Pressed|Released)$/.test(n) ? "boolean" : null);
      }
      const t = str(o), base = t.replace(/<.*/, "");
      if (base === "String") { if (!own(STRING_METHODS, n)) return OBJECT.has(n) ? RET[n] || null : bad(`Text (String) doesn't have a method called ${n}.${didYouMean(n, Object.keys(STRING_METHODS))}`, e); if (n !== "toString") attempt(() => checkArgs("", n, args.length, e.line)); return n === "split" ? "String[]" : n === "charAt" ? "char" : RET[n] || null; }
      if (t.endsWith("[]")) return n === "clone" ? t : bad(`${An({ t: "array", v: { elem: t.slice(0, -2) } })} doesn't have methods like ${n}().${n === "length" || n === "size" ? " For its size, write .length without the ( )." : ""}`, e);
      if (SAMPLE[base] || base === "float") return bad(`${An(base)} doesn't have methods like ${n}().${n === "equals" ? " Compare numbers with == ." : ""}`, e);
      if (members[base]) return members[base].includes(n) || OBJECT.has(n) ? (n === "getRobotYawPitchRollAngles" ? "YawPitchRollAngles" : RET[n] || null) : bad(`${base} doesn't have a method called ${n}.${didYouMean(n, members[base])}`, e);
      const inner = t.includes("<") ? splitArgs(t.slice(t.indexOf("<") + 1, t.lastIndexOf(">"))).filter(Boolean) : [];
      if (n === "get" || n === "getOrDefault") return inner[inner.length - 1] || null;
      return /^(size|isEmpty|containsKey)$/.test(n) && inner.length ? RET[n] : null;
    };
    const memberOf = (o, e, sc) => {
      const n = e.name;
      if (!o || n === "this") return null; if (o.main) { const v = find(n, mainEnv); return v ? v.type : own(it.globals, n) ? wrap(it.globals[n]) : missing(n, mainEnv, e); }
      const d = o.cls || declOf(o);
      if (d) {
        const f = fieldOf(d, n); if (f) return o.cls && !f.isStatic && !chain(d).some((c) => c.isInterface && c.fields.includes(f)) && !own(o.v.v.__f, n) ? bad(`${n} isn't static, so it needs an object. Make one first with new ${d.className}(...).`, e) : f.type;
        if (o.cls) { if (own(o.v.v.__f, n)) return d.className; if (it.decls.has(n) || own(it.globals, n)) return wrap(it.globals[n]); }
        if (own(decls.find((x) => x === d)?.enumValues, n) || d.isEnum || fromLibrary(d)) return null;
        return bad(it.methodList(d, n).length ? `${n} is a method, so it needs parentheses: ${n}(...).` : `${d.className || "This object"} doesn't have anything called ${n}.${didYouMean(n, [...chain(d).flatMap((c) => c.fields.map((x) => x.name).filter(Boolean)), ...it.methodNames(d)])}`, e);
      }
      if (o.host) {
        const v = o.host.v; if (own(v.__f, n)) { const r = v.__f[n]; return wrap(typeof r === "function" ? r() : r); }
        return bad(own(v.__m, n) ? `${n} is a method, so it needs parentheses: ${n}(...).` : `${v.__cls} doesn't have anything called ${n}.${didYouMean(n, [...Object.keys(v.__f || {}), ...Object.keys(v.__m || {})])}`, e);
      }
      const t = str(o); if (t.endsWith("[]")) return n === "length" ? "int" : bad(`Arrays only have .length (no ( )), not .${n}.`, e);
      if (t === "String") return bad(n === "length" ? "For text (Strings), length is a method: write .length() with parentheses." : `A String doesn't have a field called ${n}.`, e);
      if (SAMPLE[t]) return bad(`${An(t)} doesn't have a field called ${n}.`, e);
      return members[t]?.includes(n) ? bad(`${n} is a method, so it needs parentheses: ${n}(...).`, e) : null;
    };
    const value = (init, type, sc, node, what) => {
      if (init.k !== "arrlit") { fit(ty(init, sc), type, node, what); return; }
      if (type.endsWith("[]")) for (const x of init.items) value(x, type.slice(0, -2), sc, x, "Each item"); else if (type !== "var") bad(`{ } lists can only be stored in an array, like ${type}[] values = {...};`, init);
    };

    /** The type of an expression, checking everything inside it. null = can't tell. */
    const ty = (e, sc) => {
      switch (e.k) {
        case "lit": return e.t;
        case "name": return nameType(e.name, sc, e);
        case "this": { const d = inClass(sc); return d ? (d.className && !d.anon ? d.className : null) : { main: true }; }
        case "lambda": { const f = env(sc); for (const q of e.params) f.vars.set(q.name || q, { type: null }); if (e.body.k === "block") stm(e.body, f, { loops: [] }); else ty(e.body, f); return null; }
        case "mref": if (!(e.obj.k === "name" && !find(e.obj.name, sc))) ty(e.obj, sc); return null;
        case "instanceof": typeOk(e.type, e); ty(e.e, sc); return "boolean";
        case "ctorcall": case "supercall": e.args.forEach((a) => ty(a, sc)); return null;
        case "member": return memberOf(ty(e.obj, sc), e, sc);
        case "index": {
          const a = str(ty(e.obj, sc)), i = str(ty(e.idx, sc));
          if (i && SAMPLE[normType(i)] && !isIntish(normType(i))) bad(`An array index must be a whole number, but this is ${an(i)}. Use (int) if needed.`, e.idx);
          if (a && !a.endsWith("[]") && SAMPLE[a]) bad(`[ ] only works on arrays, not on ${an(a)}.`, e); return a?.endsWith("[]") ? a.slice(0, -2) : null;
        }
        case "call": { const o = e.obj ? ty(e.obj, sc) : null, args = e.args.map((a) => ty(a, sc)); return e.obj ? callOn(o, e, args, sc) : callHere(e, args, sc); }
        case "unary": {
          const t = ty(e.e, sc), s = known(t); if (e.op === "!") { needBool(t, e.e, "The ! (not) operator"); return "boolean"; }
          if (s && !NUMERIC.has(s.t)) return bad(`${e.op} only works on numbers, not on ${an(s)}.`, e); return s ? (s.t === "char" ? "int" : s.t) : null;
        }
        case "bin": {
          const l = ty(e.l, sc), r = ty(e.r, sc), a = l === "null" ? NULL : known(l), b = r === "null" ? NULL : known(r);
          if (a && b && !((a === NULL || b === NULL) && (l in BOXED || r in BOXED))) return attempt(() => it.binop(e.op, a, b, e))?.t || null;
          return e.op === "+" && (a?.t === "String" || b?.t === "String") ? "String" : /^([<>]=?|[=!]=)$/.test(e.op) ? "boolean" : null;
        }
        case "logic": needBool(ty(e.l, sc), e.l, `The ${e.op} operator`); needBool(ty(e.r, sc), e.r, `The ${e.op} operator`); return "boolean";
        case "cond": { needBool(ty(e.c, sc), e.c, "The ? : operator"); const a = ty(e.a, sc), b = ty(e.b, sc); return a && a === b ? a : null; }
        case "cast": { typeOk(e.type, e); const s = known(ty(e.e, sc)); if (s && NUMERIC.has(normType(e.type)) && !NUMERIC.has(s.t)) bad(`${An(s)} can't be cast to ${normType(e.type)}.`, e); return e.type; }
        case "assign": {
          const t = target(e.target, sc), v = ty(e.value, sc); if (e.op === "=") { fit(v, t, v === "null" ? e.value : e, e.target.name || "This array item"); return t; }
          const a = known(t), b = known(v); if (a && b) attempt(() => it.binop(e.op.slice(0, -1), a, b, e)); return t;
        }
        case "update": { const t = target(e.target, sc), s = known(t); if (s && !NUMERIC.has(s.t)) bad(`${e.op} only works on number variables.`, e); return t; }
        case "new": {
          const args = e.args.map((a) => ty(a, sc)), base = e.type.replace(/<.*/, ""), d = it.decls.get(base) || it.decls.get(base.split(".").pop()); if (base !== "Thread") typeOk(e.type, e);
          if (e.body) classBody({ ...e.body, className: "", superName: d && !d.isInterface ? base : null, interfaces: d && !d.isInterface ? [] : [base], anon: true }, sc);
          else if (d?.isAbstract) attempt(() => it.instantiate(d, [], e).next());
          else if (d && !d.isEnum) callOwn(d.ctors.length ? d.ctors.map((m) => ({ m, d })) : [{ m: { params: [] }, d }], args, `new ${d.className}`, e);
          return e.type;
        }
        case "newarr": typeOk(e.type.replace(/(\[\])+$/, ""), e); (e.sizes || []).forEach((x) => { const s = known(ty(x, sc)); if (s && !isIntish(s.t)) bad("An array size must be a whole number (int).", x); }); if (e.init) value(e.init, e.type, sc, e, "Each item"); return e.type;
      }
      return null;
    };
    /** The type of the variable being changed. */
    const target = (t, sc) => {
      if (t.k !== "name") { if (t.k === "member") { const o = ty(t.obj, sc); if (o?.host) return null; const d = o && (o.cls || declOf(o)), f = d && fieldOf(d, t.name); if (f?.isFinal && f.init) bad(`${t.name} is final (a constant), so it can't be changed.`, t); return str(memberOf(o, t, sc)); } return str(ty(t, sc)); }
      const v = find(t.name, sc); if (v) { if (v.final && v.init) bad(`${t.name} is final (a constant), so it can't be changed.`, t); return str(v.type); }
      if (elsewhere.has(t.name) && inClass(sc)) return null;
      return bad(own(it.globals, t.name) ? `${t.name} is part of the robot and can't be replaced.` : `Java can't find a variable called ${t.name}.${didYouMean(t.name, names(sc))} To create a new one, put its type first: double ${t.name} = ...;`, t);
    };
    const declare = (d, sc) => {
      typeOk(d.type, d);
      for (let s = sc; s; s = s.parent) { if (s.vars.has(d.name) && !s.isClass) { bad(`A variable called ${d.name} already exists here. Use a different name, or drop the type to change the existing one: ${d.name} = ...;`, d); break; } if (s.isRoot) break; }
      let type = d.type; if (d.init) { if (type === "var") type = ty(d.init, sc); else value(d.init, type, sc, d.init, d.name); } sc.vars.set(d.name, { type, final: d.isFinal, init: !!d.init });
    };
    const always = (c) => !c || (c.k === "lit" && c.v === true);
    const loop = (s, sc, c, cond) => { const l = { label: s.label, loop: true }; cond?.(); const alive = stm(s.body, env(sc), { ...c, loops: [...c.loops, l] }); return { alive, l }; };
    /** Checks a statement. Returns false when the code after it can never run (it always returns, breaks, or loops forever). */
    const stm = (s, sc, c) => {
      switch (s.k) {
        case "block": { const inner = env(sc); let alive = true, told = false; for (const x of s.body) { if (!alive && !told && x.k !== "empty") { told = true; bad("This line can never run, because the code before it always leaves first. Java won't accept it.", x.k === "expr" ? x.e : x); } alive = stm(x, inner, c) && alive; } return alive; }
        case "decl": declare(s, sc); return true;
        case "decls": s.decls.forEach((d) => declare(d, sc)); return true;
        case "expr": ty(s.e, sc); return true;
        case "if": { needBool(ty(s.c, sc), s.c, "An if"); const a = stm(s.a, env(sc), c), b = s.b ? stm(s.b, env(sc), c) : true; return a || b; }
        case "while": { const { l } = loop(s, sc, c, () => needBool(ty(s.c, sc), s.c, "A while loop")); return !always(s.c) || !!l.hit; }
        case "dowhile": { const { alive, l } = loop(s, sc, c); needBool(ty(s.c, sc), s.c, "A do-while loop"); return always(s.c) ? !!l.hit : alive || !!l.hit || !!l.again; }
        case "for": { const f = env(sc); for (const i of s.init) stm(i.k === "decl" || i.k === "decls" || i.k === "expr" ? i : { k: "expr", e: i }, f, c); if (s.c) needBool(ty(s.c, f), s.c, "A for loop"); const { l } = loop(s, f, c); s.upd.forEach((u) => ty(u, f)); return !always(s.c) || !!l.hit; }
        case "foreach": { typeOk(s.type, s); const a = str(ty(s.arr, sc)), f = env(sc); const el = a?.endsWith("[]") ? a.slice(0, -2) : null; if (el) fit(el, s.type, s, s.name); f.vars.set(s.name, { type: s.type === "var" ? el : s.type }); loop(s, f, c); return true; }
        case "switch": {
          const t = str(ty(s.e, sc)), inner = env(sc), l = { label: s.label }, k = { ...c, loops: [...c.loops, l] }; let alive = true, other = false;
          for (const q of s.cases) { for (const b of q.labels) { if (b.k === "default") other = true; else if (SAMPLE[t] || b.e.k !== "name") ty(b.e, sc); } alive = true; let told = false; for (const x of q.body) { if (!alive && !told && x.k !== "empty") { told = true; bad("This line can never run, because the code before it always leaves first. Java won't accept it.", x); } alive = stm(x, inner, k) && alive; } }
          return alive || !other || !!l.hit;
        }
        case "try": { let alive = stm(s.body, sc, c); for (const q of s.catches) { const f = env(sc); f.vars.set(q.name, { type: null }); alive = stm(q.body, f, c) || alive; } return s.fin ? stm(s.fin, sc, c) && alive : alive; }
        case "throw": ty(s.e, sc); return false;
        case "return": {
          const t = s.e ? ty(s.e, sc) : null; if (!c.ret) return false;
          if (c.ret === "void") { if (s.e && t !== "void") bad(`${c.name} is void, so it can't return a value.`, s); } else if (!s.e) bad(`${c.name} must return a ${slotType(c.ret)}. Add a value after return.`, s); else fit(t, c.ret, t === "null" ? s.e : s, `${c.name}'s return value`);
          return false;
        }
        case "break": case "continue": { const l = [...c.loops].reverse().find((x) => (s.to ? x.label === s.to : s.k === "break" || x.loop)); if (l) l[s.k === "break" ? "hit" : "again"] = true; return false; }
      }
      return true;
    };
    const method = (m, sc, name, ret) => {
      const f = env(sc, { isRoot: true }); for (const q of m.params) { typeOk(q.type, m); f.vars.set(q.name, { type: q.type }); } typeOk(ret, m); if (!m.body) return;
      if (stm(m.body, f, { ret, name, loops: [] }) && ret !== "void") bad(`${name} must return a ${slotType(ret)}, but it can reach the end without a return statement.`, { line: m.body.line });
    };
    const fields = (list, sc) => { for (const f of list) { if (f.k === "initblock") stm(f.body, env(sc, { isRoot: true }), { loops: [] }); else { typeOk(f.type, f); if (f.init) value(f.init, f.type, sc, f, f.name); } } };
    const classBody = (d, outer) => {
      const sc = env(outer, { decl: d, isClass: true }); for (const c of chain(d).reverse()) for (const f of c.fields) if (f.name) sc.vars.set(f.name, { type: f.type === "var" ? null : f.type, final: f.isFinal, init: !!f.init });
      const vals = p.enums?.find((x) => x.decl === d); if (vals) { vals.values.forEach((n) => sc.vars.set(n, { type: d.className, final: true, init: true })); vals.args.forEach((l) => l.forEach((a) => ty(a, sc))); }
      fields(d.fields, sc); for (const m of d.ctors) method(m, sc, `new ${d.className}`, "void"); for (const l of d.methods.values()) for (const m of l) method(m, sc, m.name, m.ret);
    };
    const mainEnv = env(null, { isClass: true }); for (const f of p.fields) if (f.name) mainEnv.vars.set(f.name, { type: f.type === "var" ? null : f.type, final: f.isFinal, init: !!f.init });
    fields(p.fields, mainEnv); for (const m of p.ctors || []) method(m, mainEnv, p.className, "void"); for (const l of p.methods.values()) for (const m of [].concat(l)) method(m, mainEnv, m.name, m.ret);
    for (const d of decls) classBody(d, mainEnv);
    if (errs.length) throw errs.reduce((a, b) => ((b.line || 0) < (a.line || 0) ? b : a));
  }

  /* ------------------------------------------------------------------ Running */
  /**
   * Runs a generator to completion synchronously (for drills and tests).
   * Throws if the code tries to wait (sleep) or runs too long.
   */
  function runSync(gen, maxSteps = 500000) {
    let steps = 0, r = gen.next();
    while (!r.done) {
      if (r.value && r.value.wait != null) throw new CodeError("sleep() doesn't belong in this exercise. Just compute and return the answer.", r.value.line || 0);
      if (++steps > maxSteps) throw new CodeError("Your code ran for too long. Is there a loop that never ends?", gen.__interp?.curLine || 0);
      r = gen.next();
    }
    return r.value;
  }

  /** Compiles source. Returns { program } or throws CodeError. */
  function compile(src) { return parse(src); }

  /** Calls one method of a compiled program with JS values; returns the Java value. */
  /** Arrays are copied, so code that changes its input can't spoil the caller's copy. */
  const copyArg = (x) => (x?.t === "array" ? V({ ...x.v, items: x.v.items.map(copyArg) }, "array") : x);
  function callMethod(program, name, args, host = {}, maxSteps) {
    args = args.map(copyArg);
    const it = new Interp(program, host); check(it);
    const gen = (function* () { yield* it.init(); return yield* it.call(name, args, null); })();
    gen.__interp = it;
    return runSync(gen, maxSteps);
  }

  const api = { addOn, check, construct, listObj, CodeError, lex, parse, compile, Interp, V, VOID, TICK, toStr, fmtDouble, jformat, runSync, callMethod, suggest, hostObj, PRIMS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MiniJava = api;
})(typeof window !== "undefined" ? window : globalThis);
