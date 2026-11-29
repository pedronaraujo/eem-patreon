# Motivos (parte 1): magia, cura, mente, social.  Cada motivo: (cor de fundo, desenho em viewBox 120).
O = '#3B2412'
AM, LAR, VERM, ROSA, VERDE, VCL, AZ, AZCL, ROXO, LIL, MAR, MARCL, CINZA, CINCL, BRANCO, PELE = (
    '#F2C14E', '#F2A43A', '#D9533B', '#E0647A', '#5E9E4B', '#8ED07A', '#4F86C6', '#9CC3E8', '#7B4FA0', '#C8A6E6',
    '#8B5A2B', '#C9935A', '#5E6670', '#AEB6BF', '#FFF8E8', '#F3C9A0')
BG = dict(azul='#DCE6F0', lilas='#E9DDF2', verde='#E2F0DF', creme='#F4ECD4', pessego='#F5E0C8', rosa='#F6DCE0', ouro='#F8EBC4', cinza='#E4E6EA')

def estrela(cx, cy, r, cor=AM, w=2):
    k = r * 0.38
    return (f'<path d="M{cx} {cy-r} L{cx+k*0.7} {cy-k*0.7} L{cx+r} {cy} L{cx+k*0.7} {cy+k*0.7} L{cx} {cy+r} '
            f'L{cx-k*0.7} {cy+k*0.7} L{cx-r} {cy} L{cx-k*0.7} {cy-k*0.7} Z" fill="{cor}" stroke-width="{w}"/>')

def estrela5(cx, cy, r, cor=AM, w=2.5):
    import math
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * 0.45
        pts.append(f'{cx + rr*math.cos(a):.1f} {cy + rr*math.sin(a):.1f}')
    return f'<path d="M{" L".join(pts)} Z" fill="{cor}" stroke-width="{w}"/>'

M = {}
M['estrela_magica'] = ('lilas', estrela(60, 58, 30, AM, 3) + estrela(88, 30, 9) + estrela(30, 86, 8) + estrela(92, 86, 6))
M['raio'] = ('azul', '<path d="M66 14 L36 64 H56 L46 106 L84 50 H62 L74 14 Z" fill="#F2C14E"/>' + estrela(28, 34, 7, BRANCO) + estrela(92, 84, 6, BRANCO))
M['meteoro'] = ('lilas', '<path d="M22 30 L66 64 M34 20 L74 56 M18 46 L58 76" stroke="#F2A43A" stroke-width="5"/>'
                '<circle cx="78" cy="78" r="20" fill="#D9533B"/><circle cx="72" cy="72" r="6" fill="#F2A43A" stroke-width="2"/><circle cx="86" cy="86" r="4" fill="#F2A43A" stroke-width="2"/>')
M['lua_estrelas'] = ('azul', '<path d="M70 20 C46 22 32 44 36 66 C40 88 62 100 84 94 C64 90 52 72 54 52 C56 36 64 26 70 20 Z" fill="#F2C14E"/>' + estrela(84, 40, 9, BRANCO) + estrela(76, 70, 6, BRANCO) + estrela(28, 30, 6, BRANCO))
M['runa'] = ('cinza', '<path d="M36 24 L84 20 L92 90 L30 98 Z" fill="#AEB6BF"/><path d="M60 34 V84 M60 46 L76 36 M60 60 L44 48 M60 72 L76 62" stroke="#4F86C6" stroke-width="5"/>')
M['pergaminho'] = ('creme', '<path d="M34 26 H82 C88 26 90 32 90 36 V88 C90 94 86 98 80 98 H38" fill="#FFF8E8"/><path d="M34 26 C26 26 24 34 28 40 H40 C44 34 42 26 34 26 Z" fill="#E9D2A6"/>'
                       '<path d="M38 98 C30 98 28 90 32 84 H46 C48 92 44 98 38 98 Z" fill="#E9D2A6"/><path d="M48 46 H80 M48 58 H80 M48 70 H72" stroke-width="2.5"/>')
M['livro'] = ('rosa', '<path d="M28 30 L72 22 L94 32 V96 L50 104 L28 94 Z" fill="#8B2F3A"/><path d="M50 40 L94 32 V96 L50 104 Z" fill="#B0453A"/>'
                  '<path d="M28 30 L50 40 V104" fill="none"/><path d="M66 56 C70 50 80 48 82 56 C80 66 70 70 66 74 C62 68 58 62 66 56 Z" fill="#F2C14E" stroke-width="2"/>')
M['livro_aberto'] = ('creme', '<path d="M14 40 C30 32 48 34 60 44 C72 34 90 32 106 40 V92 C90 84 72 86 60 96 C48 86 30 84 14 92 Z" fill="#FFF8E8"/><path d="M60 44 V96"/>'
                          '<path d="M24 50 C34 46 44 48 52 52 M24 62 C34 58 44 60 52 64 M68 52 C76 48 86 46 96 50 M68 64 C76 60 86 58 96 62" stroke-width="2"/>')
M['varinha'] = ('lilas', '<path d="M28 94 L76 46" stroke="#5B3A1E" stroke-width="8"/><path d="M28 94 L76 46" stroke="#8B5A2B" stroke-width="3"/>' + estrela5(82, 38, 16) + estrela(40, 34, 6, BRANCO) + estrela(94, 76, 6, BRANCO))
M['cajado'] = ('lilas', '<path d="M42 104 L70 36" stroke="#8B5A2B" stroke-width="7"/><path d="M70 36 C60 30 62 16 74 14 C86 12 92 24 86 32" fill="none" stroke="#8B5A2B" stroke-width="6"/>'
                   '<circle cx="76" cy="26" r="9" fill="#9CC3E8"/>' + estrela(98, 50, 6, BRANCO) + estrela(30, 40, 6, BRANCO))
M['bola_cristal'] = ('lilas', '<circle cx="60" cy="52" r="30" fill="#9CC3E8"/><path d="M46 40 C50 34 56 32 62 32" stroke="#FFF8E8" stroke-width="4" fill="none"/>'
                         '<path d="M36 84 H84 L90 100 H30 Z" fill="#8B5A2B"/>' + estrela(68, 58, 8, BRANCO))
M['cristal'] = ('lilas', '<path d="M60 14 L80 40 L70 96 H50 L40 40 Z" fill="#C8A6E6"/><path d="M60 14 V96 M40 40 H80" stroke-width="2"/>'
                    '<path d="M32 62 L42 74 L36 100 H26 L22 74 Z" fill="#9CC3E8"/><path d="M88 58 L98 72 L94 100 H82 L80 72 Z" fill="#9CC3E8"/>')
M['caldeirao'] = ('verde', '<path d="M28 58 H92 C92 80 80 94 60 94 C40 94 28 80 28 58 Z" fill="#4A4A52"/><path d="M24 56 H96 V64 H24 Z" fill="#6B6B75" stroke-width="2.5"/>'
                      '<path d="M34 94 L30 100 M86 94 L90 100" stroke-width="4"/><ellipse cx="60" cy="56" rx="30" ry="5" fill="#5FC27A" stroke-width="2.5"/>'
                      '<circle cx="50" cy="44" r="5" fill="#8EE0A1" stroke-width="2"/><circle cx="64" cy="34" r="7" fill="#8EE0A1" stroke-width="2"/><circle cx="74" cy="46" r="4" fill="#8EE0A1" stroke-width="2"/>')
M['pocao'] = ('rosa', '<path d="M50 18 H70 V40 C86 46 94 60 92 74 C90 92 76 102 60 102 C44 102 30 92 28 74 C26 60 34 46 50 40 Z" fill="#E0647A"/>'
                  '<path d="M30 70 C44 64 76 76 90 68" fill="none" stroke-width="2.5"/><path d="M46 18 H74" stroke-width="5"/><path d="M42 54 C40 60 40 66 42 70" stroke="#FFF8E8" stroke-width="4" fill="none"/>')
M['veneno'] = ('verde', '<path d="M50 18 H70 V40 C86 46 94 60 92 74 C90 92 76 102 60 102 C44 102 30 92 28 74 C26 60 34 46 50 40 Z" fill="#7FBF4D"/>'
                   '<path d="M46 18 H74" stroke-width="5"/><circle cx="60" cy="68" r="12" fill="#FFF8E8" stroke-width="2.5"/><circle cx="55" cy="66" r="2.6" fill="#3B2412" stroke="none"/><circle cx="65" cy="66" r="2.6" fill="#3B2412" stroke="none"/>'
                   '<path d="M54 78 H66" stroke-width="2.5"/>')
M['erva'] = ('verde', '<path d="M60 104 C58 80 60 50 62 22" fill="none" stroke="#5E9E4B" stroke-width="5"/>'
                 '<path d="M60 80 C44 80 32 70 30 56 C46 54 58 64 60 80 Z M61 60 C76 60 88 50 90 36 C74 34 62 44 61 60 Z M61 42 C52 40 46 32 46 22 C56 24 62 32 61 42 Z" fill="#8ED07A"/>')
M['flor'] = ('rosa', '<path d="M60 70 V106" stroke="#5E9E4B" stroke-width="5"/><path d="M60 92 C70 84 82 84 86 88 C80 98 68 98 60 92 Z" fill="#8ED07A"/>'
                 + ''.join(f'<circle cx="{60+18*c}" cy="{48+18*s}" r="13" fill="#E0647A"/>' for c, s in [(1, 0), (-1, 0), (0, 1), (0, -1), (0.7, 0.7), (-0.7, 0.7), (0.7, -0.7), (-0.7, -0.7)][:5])
                 + '<circle cx="60" cy="48" r="11" fill="#F2C14E"/>')
M['cogumelo'] = ('pessego', '<path d="M24 60 C24 34 44 20 60 20 C76 20 96 34 96 60 Z" fill="#D9533B"/><path d="M46 60 H74 L72 98 H48 Z" fill="#FFF8E8"/>'
                     '<circle cx="46" cy="40" r="6" fill="#FFF8E8" stroke-width="2"/><circle cx="72" cy="36" r="7" fill="#FFF8E8" stroke-width="2"/><circle cx="84" cy="52" r="4" fill="#FFF8E8" stroke-width="2"/>')
M['olho'] = ('azul', '<path d="M14 60 C30 36 90 36 106 60 C90 84 30 84 14 60 Z" fill="#FFF8E8"/><circle cx="60" cy="60" r="16" fill="#4F86C6"/><circle cx="60" cy="60" r="7" fill="#3B2412" stroke="none"/>'
                 '<circle cx="65" cy="55" r="3" fill="#FFF8E8" stroke="none"/><path d="M30 30 L36 38 M60 20 V30 M90 30 L84 38" stroke-width="3"/>')
M['mente'] = ('lilas', '<path d="M60 20 C40 20 28 34 30 52 C22 58 24 72 34 76 C36 90 50 98 60 92 C70 98 84 90 86 76 C96 72 98 58 90 52 C92 34 80 20 60 20 Z" fill="#E0A6C8"/>'
                  '<path d="M60 24 V90 M42 40 C48 44 48 52 42 56 M78 40 C72 44 72 52 78 56 M44 70 C50 72 52 78 50 82 M76 70 C70 72 68 78 70 82" fill="none" stroke-width="2.5"/>')
M['espiral'] = ('lilas', '<path d="M60 60 C60 54 68 54 68 60 C68 70 52 70 52 60 C52 46 76 46 76 60 C76 78 44 78 44 60 C44 38 86 38 86 60 C86 86 34 86 34 60" fill="none" stroke="#7B4FA0" stroke-width="6"/>' + estrela(92, 30, 7, AM) + estrela(26, 92, 6, AM))
M['caveira'] = ('cinza', '<path d="M60 18 C36 18 24 36 26 56 C27 66 32 72 38 76 V92 H82 V76 C88 72 93 66 94 56 C96 36 84 18 60 18 Z" fill="#FFF8E8"/>'
                    '<circle cx="46" cy="56" r="9" fill="#3B2412"/><circle cx="74" cy="56" r="9" fill="#3B2412"/><path d="M60 66 L55 76 H65 Z" fill="#3B2412"/><path d="M50 92 V84 M60 92 V84 M70 92 V84" stroke-width="2.5"/>')
M['maldicao'] = ('lilas', '<path d="M60 22 C40 22 30 36 32 52 C33 60 37 65 42 68 V80 H78 V68 C83 65 87 60 88 52 C90 36 80 22 60 22 Z" fill="#C8A6E6"/>'
                     '<circle cx="49" cy="50" r="7" fill="#3B2412"/><circle cx="71" cy="50" r="7" fill="#3B2412"/><path d="M52 66 H68" stroke-width="2.5"/>'
                     '<path d="M20 96 C30 86 40 100 50 92 C60 84 70 100 80 92 C90 84 96 94 102 90" fill="none" stroke="#7B4FA0" stroke-width="4"/>')
M['fantasma'] = ('azul', '<path d="M32 100 V54 C32 34 44 20 60 20 C76 20 88 34 88 54 V100 L78 92 L68 100 L60 92 L52 100 L42 92 Z" fill="#FFF8E8"/>'
                     '<ellipse cx="50" cy="52" rx="5" ry="7" fill="#3B2412" stroke="none"/><ellipse cx="70" cy="52" rx="5" ry="7" fill="#3B2412" stroke="none"/><ellipse cx="60" cy="70" rx="6" ry="8" fill="#3B2412" stroke="none"/>')
M['mascara'] = ('lilas', '<path d="M18 46 C34 38 50 40 60 48 C70 40 86 38 102 46 C102 66 90 80 76 78 C68 77 64 70 60 66 C56 70 52 77 44 78 C30 80 18 66 18 46 Z" fill="#7B4FA0"/>'
                    '<path d="M32 54 C38 50 46 52 48 58 C42 62 36 60 32 54 Z M88 54 C82 50 74 52 72 58 C78 62 84 60 88 54 Z" fill="#FFF8E8" stroke-width="2"/>' + estrela(60, 26, 7, AM) + estrela(92, 92, 6, AM))
M['teatro'] = ('ouro', '<path d="M22 28 H60 V58 C60 74 52 84 41 84 C30 84 22 74 22 58 Z" fill="#F2C14E"/><path d="M60 40 H98 V70 C98 86 90 96 79 96 C68 96 60 86 60 70 Z" fill="#4F86C6"/>'
                   '<path d="M30 46 C33 43 37 43 40 46 M44 46 C47 43 51 43 54 46 M32 64 C38 72 46 72 52 64" fill="none" stroke-width="2.5"/>'
                   '<path d="M68 58 C71 61 75 61 78 58 M82 58 C85 61 89 61 92 58 M70 84 C76 76 84 76 90 84" fill="none" stroke-width="2.5"/>')
M['chapeu_bruxa'] = ('lilas', '<path d="M14 88 C30 80 90 80 106 88 C96 96 24 96 14 88 Z" fill="#4A2C6E"/><path d="M36 84 C44 60 50 34 66 16 C70 30 74 36 86 40 C76 50 78 66 84 84 Z" fill="#4A2C6E"/>'
                         '<path d="M38 74 C54 70 70 70 82 74 L84 84 C68 80 52 80 36 84 Z" fill="#7B4FA0"/><rect x="54" y="72" width="12" height="10" fill="#F2C14E" stroke-width="2"/>')
M['chapeu_mago'] = ('azul', '<path d="M14 90 C30 82 90 82 106 90 C96 98 24 98 14 90 Z" fill="#2E4E8C"/><path d="M34 86 L60 14 L86 86 Z" fill="#2E4E8C"/>' + estrela(58, 52, 8, AM) + estrela(72, 70, 5, AM) + estrela(48, 74, 4, AM))
M['vassoura'] = ('azul', '<g transform="translate(10,-8)"><path d="M44 76 L92 28" stroke="#8B5A2B" stroke-width="7"/><path d="M46 64 L56 74 L40 96 C34 100 22 100 20 98 C18 96 18 84 22 78 Z" fill="#E3B55A"/>'
                     '<path d="M30 84 L40 78 M28 92 L44 82 M36 96 L48 82" stroke="#A9772A" stroke-width="2"/><path d="M44 68 L52 76" stroke="#B0453A" stroke-width="5"/>' + estrela(86, 52, 9) + estrela(70, 86, 6) + '</g>')
M['gargalhada'] = ('lilas', '<path d="M30 46 C32 72 46 86 62 86 C78 86 90 72 92 46 C80 52 44 52 30 46 Z" fill="#7A2E3A"/><path d="M34 49 C48 54 74 54 88 49 L86 56 C72 60 50 60 36 56 Z" fill="#FFF8E8" stroke-width="2"/>'
                       '<path d="M48 76 C54 72 68 72 74 76 C70 82 52 82 48 76 Z" fill="#E0647A" stroke-width="2"/>'
                       '<path d="M20 34 C16 42 16 52 20 60 M12 30 C6 42 6 56 12 66 M100 34 C104 42 104 52 100 60 M108 30 C114 42 114 56 108 66" fill="none" stroke="#7B4FA0" stroke-width="3"/>')
M['gato'] = ('lilas', '<path d="M32 98 C30 70 36 52 42 46 L36 22 L54 38 C58 37 62 37 66 38 L84 22 L78 46 C84 52 90 70 88 98 Z" fill="#4A4A52"/>'
                 '<ellipse cx="50" cy="58" rx="5" ry="6" fill="#F2C14E" stroke-width="2"/><ellipse cx="70" cy="58" rx="5" ry="6" fill="#F2C14E" stroke-width="2"/><path d="M56 70 L60 74 L64 70 Z" fill="#E0647A" stroke-width="2"/>'
                 '<path d="M88 90 C100 88 104 76 98 68" fill="none" stroke="#4A4A52" stroke-width="7"/>')
M['torre'] = ('azul', '<path d="M44 102 V48 H76 V102 Z" fill="#AEB6BF"/><path d="M38 50 L60 14 L82 50 Z" fill="#4F86C6"/><path d="M54 102 V86 C54 80 66 80 66 86 V102" fill="#8B5A2B" stroke-width="2.5"/>'
                  '<rect x="54" y="58" width="12" height="14" rx="6" fill="#F2C14E" stroke-width="2.5"/>' + estrela(92, 28, 6, AM) + estrela(26, 36, 5, AM))
M['portal'] = ('lilas', '<ellipse cx="60" cy="62" rx="30" ry="40" fill="#7B4FA0"/><ellipse cx="60" cy="62" rx="20" ry="30" fill="#C8A6E6" stroke-width="2"/><ellipse cx="60" cy="62" rx="10" ry="18" fill="#FFF8E8" stroke-width="2"/>' + estrela(96, 30, 6, AM) + estrela(24, 94, 6, AM))
M['metamorfose'] = ('verde', '<path d="M60 32 V96" stroke-width="4"/><path d="M58 50 C40 24 18 30 20 48 C22 62 40 64 58 58 Z M62 50 C80 24 102 30 100 48 C98 62 80 64 62 58 Z" fill="#F2A43A"/>'
                        '<path d="M58 62 C42 64 28 76 34 88 C40 96 54 84 58 70 Z M62 62 C78 64 92 76 86 88 C80 96 66 84 62 70 Z" fill="#E0647A"/><path d="M60 32 L52 18 M60 32 L68 18" stroke-width="2.5"/>')
M['protecao'] = ('azul', '<path d="M60 14 L96 28 C96 64 84 88 60 104 C36 88 24 64 24 28 Z" fill="#9CC3E8"/><path d="M60 26 L84 36 C84 62 76 80 60 92 C44 80 36 62 36 36 Z" fill="#FFF8E8" stroke-width="2"/>' + estrela(60, 58, 14, '#C8A6E6'))
M['coracao'] = ('rosa', '<path d="M60 98 C30 76 16 60 16 42 C16 28 26 18 40 18 C50 18 56 24 60 32 C64 24 70 18 80 18 C94 18 104 28 104 42 C104 60 90 76 60 98 Z" fill="#E0533D"/>'
                    '<path d="M32 38 C34 32 40 28 46 30" stroke="#F7B9A8" stroke-width="5" fill="none"/>')
M['coracao_bravo'] = ('ouro', '<path d="M60 96 C34 78 20 62 20 44 C20 30 30 22 42 22 C50 22 56 28 60 34 C64 28 70 22 78 22 C90 22 100 30 100 44 C100 62 86 78 60 96 Z" fill="#E0533D"/>'
                          '<path d="M60 40 L66 52 L80 54 L70 64 L72 78 L60 72 L48 78 L50 64 L40 54 L54 52 Z" fill="#F2C14E" stroke-width="2.5"/>')
M['mao_cura'] = ('verde', '<path d="M36 104 V62 C36 56 44 56 44 62 V40 C44 34 52 34 52 40 V34 C52 28 60 28 60 34 V38 C60 32 68 32 68 38 V64 L74 56 C78 50 86 54 82 60 L70 84 C66 94 60 104 52 104 Z" fill="#F3C9A0"/>'
                     '<path d="M84 18 C76 18 74 26 78 30 L84 36 L90 30 C94 26 92 18 84 18 Z" fill="#E0533D" stroke-width="2"/>' + estrela(98, 50, 5, AM) + estrela(24, 30, 5, AM))
M['bandagem'] = ('rosa', '<g transform="rotate(-40 60 60)"><rect x="20" y="44" width="80" height="32" rx="16" fill="#F3C9A0"/><rect x="46" y="44" width="28" height="32" fill="#FFF8E8" stroke-width="2.5"/>'
                     '<circle cx="54" cy="54" r="2" fill="#3B2412" stroke="none"/><circle cx="66" cy="54" r="2" fill="#3B2412" stroke="none"/><circle cx="54" cy="66" r="2" fill="#3B2412" stroke="none"/><circle cx="66" cy="66" r="2" fill="#3B2412" stroke="none"/></g>')
M['sanguessuga'] = ('verde', '<path d="M22 70 C26 50 44 44 60 52 C76 60 90 52 96 40 C104 52 98 72 80 78 C62 84 54 70 40 74 C32 76 28 82 26 86 C20 82 20 76 22 70 Z" fill="#4A6B3A"/>'
                        '<circle cx="90" cy="48" r="3" fill="#FFF8E8" stroke="none"/><path d="M40 62 C44 60 48 60 50 62 M60 66 C64 64 68 64 70 66" stroke-width="2"/>')
M['oracao'] = ('ouro', '<path d="M60 102 C50 92 42 76 44 56 L52 28 C54 22 60 24 60 30 V60 Z" fill="#F3C9A0"/><path d="M60 102 C70 92 78 76 76 56 L68 28 C66 22 60 24 60 30 V60 Z" fill="#F3C9A0"/>'
                   '<path d="M30 30 L38 38 M60 10 V20 M90 30 L82 38 M22 56 H32 M88 56 H98" stroke="#F2A43A" stroke-width="3"/>')
M['trevo'] = ('verde', ''.join(f'<path d="M60 58 C{60+a} {58+b} {60+c} {58+d} {60+e} {58+f} Z" fill="#5E9E4B"/>' for a, b, c, d, e, f in [(-30, -10, -30, -40, 0, -36), (30, -10, 30, -40, 0, -36), (-30, 10, -30, 40, 0, 36)][:0])
                + '<circle cx="46" cy="44" r="15" fill="#5E9E4B"/><circle cx="74" cy="44" r="15" fill="#5E9E4B"/><circle cx="46" cy="70" r="15" fill="#5E9E4B"/><circle cx="74" cy="70" r="15" fill="#5E9E4B"/>'
                '<path d="M60 58 C64 76 70 90 82 102" fill="none" stroke="#3E6B30" stroke-width="5"/>' + estrela(96, 24, 6, AM))
M['dados'] = ('creme', '<rect x="20" y="40" width="44" height="44" rx="8" fill="#FFF8E8" transform="rotate(-12 42 62)"/><circle cx="32" cy="54" r="4" fill="#D9533B" stroke="none"/><circle cx="44" cy="62" r="4" fill="#D9533B" stroke="none"/><circle cx="54" cy="72" r="4" fill="#D9533B" stroke="none"/>'
                  '<path d="M80 24 L104 40 L98 72 L70 78 L58 52 Z" fill="#C8A6E6"/><path d="M80 24 L80 52 L58 52 M80 52 L104 40 M80 52 L98 72" stroke-width="2"/>')
M['cartas'] = ('rosa', '<rect x="22" y="30" width="44" height="62" rx="6" fill="#FFF8E8" transform="rotate(-14 44 60)"/><rect x="54" y="26" width="44" height="62" rx="6" fill="#FFF8E8" transform="rotate(10 76 58)"/>'
                   '<path d="M78 46 C72 40 64 46 70 54 L78 62 L86 54 C92 46 84 40 78 46 Z" fill="#D9533B" stroke-width="2" transform="rotate(10 76 58)"/>')
