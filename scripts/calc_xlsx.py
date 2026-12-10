#!/usr/bin/env python3
"""calc.mjs 가 넘겨 준 표(JSON, 표준 입력)로 수식이 살아 있는 calc.xlsx 를 만든다.

    node scripts/calc.mjs        ← 이 파일은 calc.mjs 가 부른다. 따로 실행하지 않는다.

엑셀 안에서는 입력값 칸을 고치면 '다시 계산(수식)'과 '결과(수식)' 칸이 따라 바뀐다.
파일을 만든 뒤 다시 열어, 수식을 직접 계산한 결과가 calc.mjs 의 결과와 같은지 확인한다.
"""
import json
import math
import re
import sys

from openpyxl import Workbook, load_workbook
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

SHEET = '재계산표'
HEAD_ROW = 4  # 머리글 줄
FIRST = HEAD_ROW + 1


def build(data, out_path):
    rows = data['rows']
    n_in = max(len(r['inputs']) for r in rows)

    # 열 배치
    cols = ['화면', '수치', '화면 표기', '식 (읽기용)']
    for i in range(n_in):
        cols += [f'입력 {i + 1}', f'값 {i + 1}']
    c_first_in = 5
    c_calc = c_first_in + 2 * n_in
    names = ['다시 계산 (수식)', '소수 자릿수', '화면 수치 (숫자)', '범위 최소 (수식)', '범위 최대 (수식)', '따로 확인할 점',
             '결과 (수식)', '결과 (calc.mjs)', '출처', '원문 대조', '같은 수치가 나오는 다른 화면', '메모', 'id']
    cols += names
    c_dp, c_target, c_lo, c_hi, c_cav, c_res, c_res_js, c_src, c_ver, c_also, c_note, c_id = range(c_calc + 1, c_calc + 13)
    L = get_column_letter

    wb = Workbook()
    ws = wb.active
    ws.title = SHEET

    thin = Side(style='thin', color='D5DAD5')
    border = Border(bottom=thin)
    head_fill = PatternFill('solid', fgColor='2F5D46')
    in_fill = PatternFill('solid', fgColor='FFF8E1')
    calc_fill = PatternFill('solid', fgColor='EAF3EC')

    ws['A1'] = '아로마티카 발표 — 핵심 수치 재계산표'
    ws['A1'].font = Font(size=14, bold=True)
    ws['A2'] = (f"만든 날 {data['generatedAt']} · 노란 칸(입력값)을 고치면 초록 칸(다시 계산·결과)이 따라 바뀐다 · "
                '결과 = 일치 / 불일치 / 확인 필요')
    ws['A2'].font = Font(color='5B6660')

    for ci, name in enumerate(cols, start=1):
        cell = ws.cell(row=HEAD_ROW, column=ci, value=name)
        cell.font = Font(bold=True, color='FFFFFF')
        cell.fill = head_fill
        cell.alignment = Alignment(vertical='center', wrap_text=True)
    ws.row_dimensions[HEAD_ROW].height = 34

    for ri, r in enumerate(rows, start=FIRST):
        ws.cell(row=ri, column=1, value=r['screen'])
        ws.cell(row=ri, column=2, value=r['label']).font = Font(bold=bool(r['headline']))
        ws.cell(row=ri, column=3, value=r['shown'])
        ws.cell(row=ri, column=4, value=r['formula'])

        refs = []
        for i, inp in enumerate(r['inputs']):
            cn = c_first_in + 2 * i
            ws.cell(row=ri, column=cn, value=inp['label'])
            vc = ws.cell(row=ri, column=cn + 1, value=inp['value'])
            vc.fill = in_fill
            if isinstance(inp['value'], (int, float)):
                vc.number_format = '#,##0' if float(inp['value']).is_integer() else '#,##0.0###'
            refs.append(f'{L(cn + 1)}{ri}')

        n = len(refs)
        guard = f"COUNT({','.join(refs)})<{n}"

        def fill(expr, picks=None):
            """식의 {0}, {1} … 을 칸 주소로 바꾼다. picks 가 있으면 반올림 범위의 끝값으로 바꾼다."""
            def rep(m):
                i = int(m.group(1))
                if picks is None or picks[i] == 0:
                    return refs[i]
                return f"({refs[i]}{'+' if picks[i] > 0 else '-'}{abs(picks[i])!r})"
            return re.sub(r'\{(\d+)\}', rep, expr)

        calc = fill(r['xl'])
        cell = ws.cell(row=ri, column=c_calc, value=f'=IF({guard},"",{calc})')
        cell.fill = calc_fill
        cell.number_format = '#,##0.' + '0' * (max(r['dp'], 0) + 2)

        ws.cell(row=ri, column=c_dp, value=r['dp'])
        ws.cell(row=ri, column=c_target, value=r['target'])

        # 반올림된 입력값이 움직일 수 있는 범위의 모든 조합에서 최소·최대를 구한다
        idx = [i for i, inp in enumerate(r['inputs']) if inp['half']]
        if idx:
            corners = []
            for mask in range(1 << len(idx)):
                picks = [0] * n
                for bit, i in enumerate(idx):
                    half = r['inputs'][i]['half']
                    picks[i] = half if mask & (1 << bit) else -half
                corners.append(fill(r['xl'], picks))
            joined = ','.join(corners)
            lo, hi = f'MIN({joined})', f'MAX({joined})'
        else:
            lo = hi = f'{L(c_calc)}{ri}'
        for cn, f in ((c_lo, lo), (c_hi, hi)):
            c = ws.cell(row=ri, column=cn, value=f'=IF({guard},"",{f})')
            c.number_format = '#,##0.0###'
        ws.cell(row=ri, column=c_cav, value=r['caveat'] or None)

        calc_ref, dp_ref, tg_ref = f'{L(c_calc)}{ri}', f'{L(c_dp)}{ri}', f'{L(c_target)}{ri}'
        lo_ref, hi_ref, cav_ref = f'{L(c_lo)}{ri}', f'{L(c_hi)}{ri}', f'{L(c_cav)}{ri}'
        if r['cmp'] == 'gte':
            match = f'{calc_ref}>={tg_ref}'
        else:
            match = f'ABS(ROUND({calc_ref},{dp_ref})-{tg_ref})<0.000000001'
        if idx:
            # 화면 수치로 반올림될 수 있는 구간 [화면 − h, 화면 + h) 이 [최소, 최대] 와 겹치는지
            h = repr(float(r['bin']))
            in_range = (f'AND({lo_ref}<={tg_ref}+{h}+0.000000001,'
                        f'{hi_ref}>={tg_ref}-{h}-0.000000001)')
            tail = f'IF({in_range},"확인 필요","불일치")'
        else:
            tail = '"불일치"'
        res = f'=IF({guard},"확인 필요",IF({cav_ref}<>"","확인 필요",IF({match},"일치",{tail})))'
        c = ws.cell(row=ri, column=c_res, value=res)
        c.fill = calc_fill
        c.font = Font(bold=True)

        ws.cell(row=ri, column=c_res_js, value=r['result'])
        ws.cell(row=ri, column=c_src, value=r['source'])
        ws.cell(row=ri, column=c_ver, value=r['verify'])
        ws.cell(row=ri, column=c_also, value=r['also'] or None)
        ws.cell(row=ri, column=c_note, value=r['note'] or None)
        ws.cell(row=ri, column=c_id, value=r['id'])

        for ci in range(1, len(cols) + 1):
            c = ws.cell(row=ri, column=ci)
            c.border = border
            wrap = ci in (2, 4, c_src, c_ver, c_note) or (c_first_in <= ci < c_calc and (ci - c_first_in) % 2 == 0)
            c.alignment = Alignment(vertical='top', wrap_text=wrap)

    last = FIRST + len(rows) - 1

    # 결과 칸 색 (수식 결과에 따라)
    rng = f'{L(c_res)}{FIRST}:{L(c_res_js)}{last}'
    for text, fg, color in (('일치', 'E4F2EA', '1D6B45'), ('불일치', 'FBE6E3', 'A3271F'), ('확인 필요', 'FBF0D3', '7A5300')):
        ws.conditional_formatting.add(rng, CellIsRule(operator='equal', formula=[f'"{text}"'],
                                                      fill=PatternFill('solid', bgColor=fg), font=Font(color=color, bold=True)))

    widths = {1: 7, 2: 30, 3: 16, 4: 40, c_calc: 16, c_dp: 8, c_target: 12, c_lo: 13, c_hi: 13, c_cav: 16,
              c_res: 12, c_res_js: 12, c_src: 44, c_ver: 44, c_also: 20, c_note: 70, c_id: 26}
    for i in range(n_in):
        widths[c_first_in + 2 * i] = 26
        widths[c_first_in + 2 * i + 1] = 17
    for ci, w in widths.items():
        ws.column_dimensions[L(ci)].width = w
    ws.freeze_panes = ws.cell(row=FIRST, column=4)
    ws.auto_filter.ref = f'A{HEAD_ROW}:{L(len(cols))}{last}'

    # ── 요약 시트 ──
    s = wb.create_sheet('요약')
    s['A1'] = '아로마티카 발표 — 핵심 수치 재계산표'
    s['A1'].font = Font(size=14, bold=True)
    s['A2'] = f"만든 날 {data['generatedAt']}"
    res_rng = f"'{SHEET}'!{L(c_res)}{FIRST}:{L(c_res)}{last}"
    s['A4'], s['B4'], s['C4'] = '결과', '건수 (수식)', '건수 (calc.mjs)'
    for c in ('A4', 'B4', 'C4'):
        s[c].font = Font(bold=True)
    for i, (name, key) in enumerate((('일치', 'match'), ('불일치', 'mismatch'), ('확인 필요', 'check')), start=5):
        s[f'A{i}'] = name
        s[f'B{i}'] = f'=COUNTIF({res_rng},"{name}")'
        s[f'C{i}'] = data['summary'][key]
    s['A8'], s['B8'], s['C8'] = '전체', '=SUM(B5:B7)', data['summary']['total']

    s['A10'] = '읽는 법'
    s['A10'].font = Font(bold=True)
    guide = [
        "화면 표기: 발표 화면에 적힌 값. 다시 계산: 입력값을 수식에 넣어 계산한 값.",
        "일치: 다시 계산한 값을 화면과 같은 자릿수로 반올림하면 화면 수치와 같다.",
        "불일치: 입력값이 있는데 다시 계산한 값이 화면과 다르다. 차이는 메모에 적었다.",
        "확인 필요: 입력값이 없거나, 반올림된 입력값의 범위 안에서만 맞거나, 식·기준을 팀이 확정해야 한다.",
        "범위 최소·최대: 반올림된 입력값(예: 백만 원 단위 표)이 반올림 전에 가질 수 있는 값으로 계산한 결과의 범위.",
        "'식 (읽기용)'에는 억 원 단위로 줄인 숫자를 적었다. 실제 계산은 입력값 칸의 원문 숫자로 한다.",
    ]
    for i, line in enumerate(guide, start=11):
        s[f'A{i}'] = line

    r0 = 11 + len(guide) + 1
    s[f'A{r0}'] = '원문 대조에 연 자료 (DART 공시 · 발행처 원문)'
    s[f'A{r0}'].font = Font(bold=True)
    s[f'A{r0 + 1}'] = data['checkNote']
    for i, d in enumerate(data['docs'], start=r0 + 2):
        s[f'A{i}'] = f"{d['title']} · 접수번호 {d['rcp']} · {d['filed']} 제출" if d['rcp'] else f"{d['title']} · {d['filed']}"
        s[f'B{i}'] = d['url']
        s[f'C{i}'] = ' / '.join(d['sections'])
    s.column_dimensions['A'].width = 60
    s.column_dimensions['B'].width = 56
    s.column_dimensions['C'].width = 80

    wb.calculation.fullCalcOnLoad = True
    wb.save(out_path)
    return {'calc': c_calc, 'res': c_res, 'first': FIRST}


# ───────────────────────── 수식 검산 ─────────────────────────
# 엑셀이 없어도 수식이 맞는지 확인하려고, 이 파일에서 쓰는 수식만 계산하는 작은 계산기를 둔다.
TOKEN = re.compile(r'\s*(?:(\d+\.?\d*(?:[eE][-+]?\d+)?)|"([^"]*)"|([A-Z]+\d+)|([A-Z]+)(?=\()|(<>|<=|>=|[-+*/(),<>=]))')


COMPARE = {
    '=': lambda a, b: a == b,
    '<>': lambda a, b: a != b,
    '<': lambda a, b: a < b,
    '>': lambda a, b: a > b,
    '<=': lambda a, b: a <= b,
    '>=': lambda a, b: a >= b,
}


def xl_round(x, d):
    f = 10 ** d
    y = x * f
    return math.copysign(math.floor(abs(y) + 0.5), y) / f


class Calc:
    def __init__(self, ws):
        self.ws = ws

    def cell(self, ref):
        v = self.ws[ref].value
        if isinstance(v, str) and v.startswith('='):
            return self.run(v[1:])
        return v

    def run(self, text):
        self.toks = []
        pos = 0
        while pos < len(text):
            m = TOKEN.match(text, pos)
            if not m:
                raise ValueError(f'수식을 읽지 못함: {text[pos:pos + 20]!r}')
            n, s, ref, fn, op = m.groups()
            if n is not None:
                self.toks.append(('num', float(n)))
            elif s is not None:
                self.toks.append(('str', s))
            elif ref is not None:
                self.toks.append(('ref', ref))
            elif fn is not None:
                self.toks.append(('fn', fn))
            else:
                self.toks.append(('op', op))
            pos = m.end()
        self.i = 0
        v = self.expr()
        if self.i != len(self.toks):
            raise ValueError('수식 끝에 남은 글자가 있다')
        return v

    def peek(self):
        return self.toks[self.i] if self.i < len(self.toks) else (None, None)

    def take(self, kind=None, val=None):
        t = self.peek()
        if (kind and t[0] != kind) or (val is not None and t[1] != val):
            raise ValueError(f'수식 구조가 예상과 다르다: {t}')
        self.i += 1
        return t

    def expr(self):
        a = self.add()
        t = self.peek()
        if t[0] == 'op' and t[1] in COMPARE:
            self.i += 1
            b = self.add()
            return COMPARE[t[1]](a, b)
        return a

    def add(self):
        a = self.mul()
        while self.peek() in (('op', '+'), ('op', '-')):
            op = self.take()[1]
            b = self.mul()
            a = a + b if op == '+' else a - b
        return a

    def mul(self):
        a = self.unary()
        while self.peek() in (('op', '*'), ('op', '/')):
            op = self.take()[1]
            b = self.unary()
            a = a * b if op == '*' else a / b
        return a

    def unary(self):
        if self.peek() == ('op', '-'):
            self.i += 1
            return -self.unary()
        return self.primary()

    def skip_arg(self):
        """IF 에서 고르지 않은 쪽은 계산하지 않고 건너뛴다."""
        depth = 0
        while True:
            t = self.peek()
            if t[0] is None:
                raise ValueError('괄호가 닫히지 않았다')
            if t == ('op', '('):
                depth += 1
            elif t == ('op', ')'):
                if depth == 0:
                    return
                depth -= 1
            elif t == ('op', ',') and depth == 0:
                return
            self.i += 1

    def primary(self):
        kind, val = self.peek()
        if kind == 'num' or kind == 'str':
            self.i += 1
            return val
        if kind == 'ref':
            self.i += 1
            saved = (self.toks, self.i)
            v = self.cell(val)
            self.toks, self.i = saved
            return '' if v is None else v
        if kind == 'op' and val == '(':
            self.i += 1
            v = self.expr()
            self.take('op', ')')
            return v
        if kind == 'fn':
            self.i += 1
            self.take('op', '(')
            if val == 'IF':
                cond = self.expr()
                self.take('op', ',')
                if cond:
                    v = self.expr()
                    self.take('op', ',')
                    self.skip_arg()
                else:
                    self.skip_arg()
                    self.take('op', ',')
                    v = self.expr()
                self.take('op', ')')
                return v
            args = [self.expr()]
            while self.peek() == ('op', ','):
                self.i += 1
                args.append(self.expr())
            self.take('op', ')')
            if val == 'COUNT':
                return sum(1 for a in args if isinstance(a, (int, float)) and not isinstance(a, bool))
            if val == 'ROUND':
                return xl_round(args[0], int(args[1]))
            if val == 'ABS':
                return abs(args[0])
            if val == 'MIN':
                return min(args)
            if val == 'MAX':
                return max(args)
            if val == 'AND':
                return all(args)
            raise ValueError(f'모르는 함수: {val}')
        raise ValueError(f'수식 구조가 예상과 다르다: {(kind, val)}')


def verify(data, out_path, pos):
    wb = load_workbook(out_path)  # 다시 열리는지 확인
    ws = wb[SHEET]
    calc = Calc(ws)
    L = get_column_letter
    bad = []
    counts = {'일치': 0, '불일치': 0, '확인 필요': 0}
    for k, r in enumerate(data['rows']):
        ri = pos['first'] + k
        got = calc.cell(f"{L(pos['res'])}{ri}")
        counts[got] = counts.get(got, 0) + 1
        if got != r['result']:
            bad.append(f"{r['id']}: 엑셀 수식 결과 {got} ≠ calc.mjs 결과 {r['result']}")
        val = calc.cell(f"{L(pos['calc'])}{ri}")
        if r['value'] is None:
            if val != '':
                bad.append(f"{r['id']}: 입력값이 없는데 엑셀 수식이 값을 냈다")
        elif abs(val - r['value']) > 1e-9 * max(1.0, abs(r['value'])):
            bad.append(f"{r['id']}: 엑셀 수식 값 {val} ≠ calc.mjs 값 {r['value']}")
    s = data['summary']
    if (counts['일치'], counts['불일치'], counts['확인 필요']) != (s['match'], s['mismatch'], s['check']):
        bad.append(f'요약 건수가 다르다: 엑셀 {counts} / calc.mjs {s}')
    if '요약' not in wb.sheetnames:
        bad.append('요약 시트가 없다')
    return bad


def main():
    out_path = sys.argv[1]
    data = json.load(sys.stdin)
    pos = build(data, out_path)
    bad = verify(data, out_path, pos)
    if bad:
        print('calc.xlsx 수식 검산 실패:', file=sys.stderr)
        for b in bad:
            print('  ' + b, file=sys.stderr)
        sys.exit(1)
    print(f"calc.xlsx: {len(data['rows'])}행, 수식 검산 통과 (다시 열어 수식을 계산한 결과가 calc.mjs 와 같음)")


if __name__ == '__main__':
    main()
