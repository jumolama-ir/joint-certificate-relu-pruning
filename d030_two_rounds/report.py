from pathlib import Path
import json, collections
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
ROOT=Path(__file__).resolve().parent.parent.parent
OUT=Path(__import__('sys').argv[1]) if len(__import__('sys').argv)>1 else Path(__file__).resolve().parent/'劉維立_D-030A_精確大整數與延遲軌跡研究附錄.docx'
d=Document();sec=d.sections[0];sec.page_width=Inches(8.27);sec.page_height=Inches(11.69)
sec.top_margin=Inches(.68);sec.bottom_margin=Inches(.67);sec.left_margin=sec.right_margin=Inches(.85)
for sty in ['Normal','Title','Heading 1','Heading 2','Caption','Header','Footer']:
 st=d.styles[sty];st.font.name='Times New Roman';st.font.color.rgb=RGBColor.from_string('202020')
 rpr=st.element.get_or_add_rPr(); f=rpr.find(qn('w:rFonts'))
 if f is None:f=OxmlElement('w:rFonts');rpr.insert(0,f)
 for k in ('asciiTheme','hAnsiTheme','eastAsiaTheme','cstheme'):
  if qn('w:'+k) in f.attrib:del f.attrib[qn('w:'+k)]
 f.set(qn('w:eastAsia'),'Noto Serif CJK TC')
normal=d.styles['Normal'];normal.font.size=Pt(10.5);normal.paragraph_format.space_after=Pt(5);normal.paragraph_format.line_spacing=1.05
for s,sz in [('Title',19),('Heading 1',15),('Heading 2',12.5),('Caption',9.5),('Header',9),('Footer',9)]:
 st=d.styles[s];st.font.size=Pt(sz)
 if s.startswith('Heading'):
  st.font.bold=True;st.paragraph_format.space_before=Pt(8);st.paragraph_format.space_after=Pt(4)
for b in d.styles['Title'].element.xpath('./w:pPr/w:pBdr/w:bottom'):b.set(qn('w:val'),'nil')
def P(s,style=None):return d.add_paragraph(s,style=style)
def H(s):return d.add_heading(s,1)
def table(head,data,widths=None,small=10.5):
 t=d.add_table(rows=1,cols=len(head));t.alignment=WD_TABLE_ALIGNMENT.CENTER;t.autofit=False
 t.style='Table Grid'
 if widths:
  for col,w in zip(t.columns,widths):col.width=Inches(w)
 for i,v in enumerate(head):t.rows[0].cells[i].text=v
 trPr=t.rows[0]._tr.get_or_add_trPr();trPr.append(OxmlElement('w:tblHeader'))
 for row in data:
  c=t.add_row().cells
  for i,v in enumerate(row):c[i].text=str(v)
 for ir,row in enumerate(t.rows):
  for j,c in enumerate(row.cells):
   if widths:c.width=Inches(widths[j])
   c.vertical_alignment=WD_CELL_VERTICAL_ALIGNMENT.CENTER
   tcPr=c._tc.get_or_add_tcPr();shade=OxmlElement('w:shd');shade.set(qn('w:fill'),'DCE7EF' if ir==0 else ('F4F6F8' if ir%2==0 else 'FFFFFF'));tcPr.append(shade)
   for pp in c.paragraphs:
    pp.paragraph_format.space_after=Pt(2);pp.paragraph_format.space_before=Pt(2);pp.paragraph_format.line_spacing=1.0
    if j>0 and len(c.text)<22:pp.alignment=WD_ALIGN_PARAGRAPH.RIGHT
    for r in pp.runs:r.font.size=Pt(small);r.font.bold=(ir==0)
 return t
header=sec.header.paragraphs[0];header.text='劉維立　稀疏神經網路與多面體對偶圖研究';header.alignment=WD_ALIGN_PARAGRAPH.RIGHT
footer=sec.footer.paragraphs[0];footer.alignment=WD_ALIGN_PARAGRAPH.CENTER;footer.add_run('D-030A 研究附錄　')
fld=OxmlElement('w:fldSimple');fld.set(qn('w:instr'),'PAGE');footer._p.append(fld)
H0=Path(__file__).resolve().parent
S=json.load(open(H0/'summary.json'));U=json.load(open(H0/'test-traj.json'));L=json.load(open(H0/'lift-tests.json'))
A=json.load(open(H0/'margin-confirm.json')) if (H0/'margin-confirm.json').exists() else []
W=json.load(open(H0/'widths.json')) if (H0/'widths.json').exists() else {}
def f(x):return f'{x:.2f}'
def pct(x):return f'{100*x:.1f}%'
def name(s):return s.replace('new-BreastCancer_','BC ').replace('new-Wine_','Wine ').replace('_',' ')
def eq(s):
 p=P(s);p.alignment=WD_ALIGN_PARAGRAPH.CENTER;return p
def split():d.add_page_break()
d.core_properties.author='劉維立'
d.add_paragraph('D-030A 精確大整數與延遲軌跡研究附錄',style='Title')
P('研究者：劉維立　研究日期：2026 年 12 月 28 日')
H('一、研究目的與主要結果')
c=S['B_T'];rt=S['R_T']
P(f'本次承接 12/22、23 三份先導與補驗。原 D029A C 為 B，原 D030A 精確 gcd/Q/cmp 為 R，新 T 在 R 增加索引化切面係數重用及延遲軌跡。此次固定四個新種子及三模式，每案一輪；預定 {S["planned"]} 次，記錄 {S["recorded"]} 次，完成 {S["status"]["ok"]} 次，逾時 {S["status"]["timeout"]} 次，錯誤 {S["status"]["error"]} 次。')
if c['n']:
 P(f'共同成功 B/T 配對 {c["n"]} 個模型，壁鐘加總 {f(c["baseline_s"])} → {f(c["new_s"])} 秒，降幅 {pct(c["wall_reduction"])}，{c["wall_wins"]}/{c["n"]} 模型較快，RSS 幾何平均降幅 {pct(c["rss_reduction"])}。R/T 共同成功 {rt["n"]} 案，壁鐘加總降幅 {pct(rt["wall_reduction"])}。單輪探索，不宣稱統計顯著。')
if any('12d_' in x['case'] and x['runs'].get('T',{}).get('status')=='ok' and x['runs'].get('B',{}).get('status')=='timeout' for x in S['cases']):
 z=next(x for x in S['cases'] if '12d_' in x['case'])
 P(f'12 維 BC 1201：B/R 達 180 秒逾時，T 完整核驗 {f(z["runs"]["T"]["wall_s"])} 秒，實剪 {z["runs"]["T"]["initial"]}→{z["runs"]["T"]["remaining"]} 條；B 有未完成核驗中間紀錄，R 無 checkpoint。只能比較上限內完成率，不計其精確速度倍率。')
P('研究主張限於精確等價性及已量測工作量。保留所有種子、逾時與負面結果。T 並非 12/22 先導 G/L 的合併，且不改變剪枝判定、分類間隔與最終選模。')
H('二、既有精確大整數運算')
P('R 以歐幾里得算法遇 1 立即終止，正規分母為 1 或零分子直接回傳正規值，同正分母比較分子，其餘各算一次交叉乘積。所有有效有理數仍使用精確任意精度整數。')
P('先導 G：若兩端點切面值 a,b 異號，g=gcd(|a|,|b|)>0，則 a v−b u=g[(a/g)v−(b/g)u]。正比例代表同一齊次幾何點，先除公因數可降低中間位長。先導改善效果不一致，本次 T 不啟用 G/L。')
H('三、既有高維實證及待補缺口')
table(['歷史驗證','原 B → R（流程秒）','觀察'],[
 ['9D BC 1097／2×2','20.374 → 17.439','實剪一條'],
 ['9D Wine 1151／2×2','18.107 → 17.839','實剪一條'],
 ['10D BC 1109／2×1','73.718 → 74.083','實剪，R 略慢'],
 ['11D BC 1163／2×1','131.818 → 114.499','實剪一條'],
 ['12D Wine 1171／2×1','106.243 → 102.208','實剪一條']],[2.25,2.45,1.85])
P('歷史資料：12/23「高維較寬模型補充」及「11至12維真剪枝補驗」README 與原始結果。同模型 B、R 配對成功並保留測試預測。上述為各期子程序流程加核驗秒，不混入此次新配對。歷史單輪仍須新增種子驗證。')
split()
H('四、頂點索引及精確延遲重建定理')
P('固定升維真頂點集合 V，以 ordinal i 表示頂點 wᵢ，保留原 Map 次序。升維座標索引 d，分母索引 D=d+1。投影 P(wᵢ)=(wᵢ[0],…,wᵢ[d−1],wᵢ[D])。切面函數 hᵢ(t)=(1−t)aᵢ+t bᵢ，其中 aᵢ=R wᵢ[d]、bᵢ=aᵢ−v·P(wᵢ)。')
P('每個切片只建一次係數，串流掃描直接回傳索引對；原精確緊束集合與退化秩判斷不變。對相鄰 i,j，以 a,b,c,e 表示兩端的係數，未約分的齊次軌跡：')
eq('p₀ = a P(wⱼ) − c P(wᵢ)，p₁ = b P(wⱼ) − e P(wᵢ)')
P('只計分母 D₀=p₀[d]、D₁=p₁[d]，對 s=+1 或 −1，先求有效區間：')
eq('Iₛ = [lo, hi] ∩ {s hᵢ(t) ≥ 0} ∩ {−s hⱼ(t) ≥ 0}')
eq('∩ {s[(1−t)D₀+t D₁] > 0}')
P('不等式全為仿射，由原 exact constrain 保留開閉端點。兩個方向皆空時不建構向量。任一方向非空時，嚴格分母條件確保聯合向量非零，正 gcd 約分不改變分母符號、零集合或有效區間。因此與原先約分後求區間完全等價，輸出同一規範化向量及精確參數區間。若另一方向亦有效，重用已建向量。')
H('五、運算量與資源邊界')
P('令 n 為頂點數，E 為通過候選篩選的真邊數，M 為具有非空有效區間的邊數。忽略位長與搜尋成本，原軌跡向量工作量 O(Ed)，新為 O(nd+E+Md)，增加 O(n) 個係數與符號工作區；M 接近 E 時不保證加速。BigInt 本身非單位成本；幾何區域數最壞仍為指數成長。')
P('限定使用 D029 C 精確串流與頂點數 ≤65,536；超限回到原軌跡流程。此門檻是演算法工作區保護，不是程序硬 RSS 上限。T 僅在當前不可變頂點集合中使用，不啟用跨輪快取。最終核驗停用 T 並回到 D026 原靜態幾何。')
H('六、演算法流程')
table(['原 R','新 T'],[['每條邊重取端點投影及切面係數','單次切片建立索引與精確係數'],['先完整建立 p₀,p₁ 並約分','只計 D₀,D₁，先判斷 Iₛ'],['判斷兩方向有效區間','僅有效邊建立向量與約分'],['輸出有效軌跡','輸出相同軌跡及精確區間']],[3.2,3.35])
split()
H('七、正確性檢查')
table(['測試內容','結果'],[['基本 gcd、Q、cmp 對照','59,931 次'],['升維模板／幾何探測／完整路徑',f'{L["templates"]}／{L["geometryTests"]}／{L["paths"]}'],['新索引／延遲重建直接等價測試',f'{U["instances"]} 案，{U["trajectoryChecks"]:,} 條逐項一致'],['低維獨立頂點集合檢查',f'{U["probeChecks"]} 次'],['高維固定切片','9、10、11、12 維'],['程式凍結與結果逐欄比對','通過已記錄成功配對']],[4.6,1.95])
P('包含嚴格或閉合端點、縮短區間、單點區間與 151 位元大整數係數；直接比較完整軌跡陣列，並以低維完整靜態頂點列舉檢查集合。')
H('八、獨立模型與預先設定')
P('新種子固定於正式計時前。兩個資料集 Wine、Breast Cancer；60/20/20 分層切分，訓練尺度，量化輸入 1/64、權重 1/32。八初始化按訓練死神經元數、量化驗證集正確率與損失選擇，不使用測試集選模。')
table(['模型與新種子','架構','執行次序','各版上限'],[['BC 9d 1181','2×2','B、R、T','75 秒'],['Wine 10d 1187','2×1','T、B、R','120 秒'],['Wine 11d 1193','2×1','R、T、B','180 秒'],['BC 12d 1201','2×1','B、T、R','180 秒']],[2.6,1.05,1.45,1.45])
P('各模式單程序、相同模型、最多一剪枝一微調，完整流程加最終核驗。此次僅一輪三模式交錯順序，由新模型補足歷史多種子，但不是每種模型兩次重測。以完整壁鐘及程序峰值 RSS 比較。')
H('九、模型幾何及實際寬度')
if W:
 table(['模型','曾活化','切換寬度','滿維區','連線輸入維'],[[name(k.removesuffix('.json')),'×'.join(map(str,v['activeWidth'])),'×'.join(map(str,v['switchingWidth'])),v['masks'],v['nnzInput']] for k,v in W.items()],[2.4,1.12,1.12,.86,1.05])
P('形式架構不等同實際全切換寬度，輸入維指具有非零隱藏連線的維數。')
split()
H('十、正式配對效能')
def cell(x,mode,k,formatter=f):
 z=x['runs'].get(mode)
 if not z:return '未執行'
 if z['status']!='ok':return ('逾時' if z['status']=='timeout' else '錯誤')
 return formatter(z[k])
table(['模型','B 秒','R 秒','T 秒','B/T'],[[name(x['case']),*[cell(x,m,'wall_s') for m in ['B','R','T']],f(x['runs']['B']['wall_s']/x['runs']['T']['wall_s']) if all(m in x['runs'] and x['runs'][m]['status']=='ok' for m in ['B','T']) else '—'] for x in S['cases']],[2.4,1.04,1.04,1.04,1.03])
P('僅同模型皆成功比較秒數；逾時不以限時數值替代。RSS 為程序實際峰值，包含非幾何工作集。')
table(['模型','B MB','R MB','T MB'],[[name(x['case']),*[cell(x,m,'rss',lambda n:f'{n/1e6:.1f}') for m in ['B','R','T']]] for x in S['cases']],[2.65,1.3,1.3,1.3])
H('十一、剪枝、微調及測試集結果')
rows=[]
for x in S['cases']:
 z=x['runs'].get('T',{})
 if z.get('status')=='ok':rows.append([name(x['case']),f'{z["initial"]}→{z["remaining"]}',f'{z["prune"]}/{z["tune"]}',f'{z["ref_test"]}/{z["test_n"]}',f'{z["test"]}/{z["test_n"]}',z['changed']])
table(['模型','連線','剪／調','原測試','最終','變動'],rows,[2.4,.89,.82,.82,.82,.8])
P('同模型至少兩個成功版本的三個模型逐欄精確比對接受／拒絕紀錄、誤差、最終權重、測試預測及軌跡證書資料；結果一致。12 維僅 T 完成，未作完整證書跨版等價比較。原本與最終測試預測變動另列，非分類間隔保證所有未見點不變。')
H('十二、延遲向量建構消融')
rows=[]
for x in S['cases']:
 z=x['trajectory']
 if z:
  e=z['d030t_edges'];a=z['d030t_vector_avoids']
  rows.append([name(x['case']),f'{e:,}',f'{z["d030t_vector_builds"]:,}',f'{a:,}',pct(a/e) if e else '—'])
table(['模型','候選邊','實際建構','免建構','免建比例'],rows,[2.4,1.04,1.04,1.04,1.03])
P('計數僅針對啟用 T 的升維切片工作，不能解讀成整體 CPU 時間或記憶體減幅。')
split()
H('十三、獨立 Fraction 檢查')
P(f'成功 T 路徑中獨立檢查通過 {len(A)} 個模型、{sum(r["accepted"] for r in A)} 條接受路徑、{sum(r["point_checks"] for r in A):,} 次指定訓練點檢查及 {sum(r["test_n"] for r in A)} 筆模型－測試資料點。重算最終權重及全部測試預測，五個有理參數點（0、1/4、1/2、3/4、1）檢查指定訓練點分類間隔。此有限探測不取代全連續證明。')
G=json.load(open(H0/'geometry-audit.json')) if (H0/'geometry-audit.json').exists() else []
if G:
 P(f'另以獨立 Python 靜態精確覆核 {sum(r.get("status")=="ok" for r in G)}/{len(G)} 案，保留逾時及失敗。首個接受路徑於 1/2、1 進行幾何與誤差，含最終權重圖/誤差/預測覆核。')
H('十四、主要研究貢獻及限制')
P('索引化延遲重建從有效參數區間出發，而非先建立所有高維齊次向量；向量、約分及跨頂點重複投影均可減少。這一修改不依賴訓練資料的概率假設，正確性來自正齊次縮放及仿射不等式。效能則與實際幾何、退化及整數位長有關。')
P('本次 9–12 維新種子採小型兩隱藏層量化模型，正式模型不代表更寬、更深神經網路的所有行為。各模式一輪；不同種子/資料集/網路架構不能隔離維度影響。保留 D029 C 作保守預設，T 先列候選策略；後續需重複反轉配對、控制架構和有效切換寬度、比較時間及記憶體。')
P('未查核學術新穎性，亦不把指定訓練點保護提升為任意測試資料的普遍保證。最壞組合成長與大整數位長仍有限制。')
H('十五、重現性資料')
P('本次程式 baseline/、core/、traj/；凍結 protocol.json 與 source-sha256.json；models/ 為四個新量化模型；results/ 保留執行紀錄、checkpoint、精確證書；summary.json/csv 為可追溯彙整，THEORY.md 提供數學證明，margin-confirm.json 與幾何稽核記錄為獨立檢查。')
P('歷史資料以原始 ZIP 隨附，包含 12/22 先導、12/23 較寬補驗、11至12 維真剪枝補驗，互相區分且保留負面結果。')
d.save(OUT)
