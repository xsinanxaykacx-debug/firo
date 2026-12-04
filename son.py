import pandas as pd
from openpyxl import Workbook
from openpyxl.utils.dataframe import dataframe_to_rows
from openpyxl.styles import Font

# ------------------------------------------------------------------
# 1) DOSYALARI OKU
# ------------------------------------------------------------------
df1 = pd.read_excel("dosya1.xlsx")   # 230 sütun
df2 = pd.read_excel("dosya2.xlsx")   # 311 sütun

df1.columns = df1.columns.str.strip()
df2.columns = df2.columns.str.strip()

print("df1:", df1.shape, "| df2:", df2.shape)

# ------------------------------------------------------------------
# 2) SÜTUN FARKLARINI RAPORLA
# ------------------------------------------------------------------
s1, s2 = set(df1.columns), set(df2.columns)
sadece_df1 = sorted(s1 - s2)
sadece_df2 = sorted(s2 - s1)
ortak      = sorted(s1 & s2)

print(f"Ortak: {len(ortak)} | Sadece df1: {len(sadece_df1)} | Sadece df2: {len(sadece_df2)}")
print(f"Birleşimde beklenen sütun: {len(ortak) + len(sadece_df1) + len(sadece_df2)}")

# ------------------------------------------------------------------
# 3) ALT ALTA BİRLEŞTİR (hepsini tut)
# ------------------------------------------------------------------
birlesik = pd.concat([df1, df2], ignore_index=True, sort=False)

# Sütun sırası: önce df2 (311'lik) sırası, sonra sadece df1'de olan 13 sütun
sira = list(df2.columns) + [c for c in df1.columns if c not in s2]
birlesik = birlesik[sira]

# ------------------------------------------------------------------
# 4) TARİHİ DÜZELT  (format: gg-aa-yyyy  ->  %d-%m-%Y)
# ------------------------------------------------------------------
ham_tarih = birlesik["Tarih"].astype(str).str.strip()

# Aşama 1: gg-aa-yyyy  (asıl format)
t = pd.to_datetime(ham_tarih, format="%d-%m-%Y", errors="coerce")

# Aşama 2: gg-aa-yyyy ss:dd (saat de varsa)
kalan = t.isna()
t[kalan] = pd.to_datetime(ham_tarih[kalan], format="%d-%m-%Y %H:%M", errors="coerce")

# Aşama 3: genel parser (dayfirst=True -> 01-09-2019 = 1 Eylül)
kalan = t.isna()
t[kalan] = pd.to_datetime(ham_tarih[kalan], errors="coerce", dayfirst=True)

# Aşama 4: Excel seri numarası ihtimali
kalan = t.isna()
sayisal = pd.to_numeric(ham_tarih[kalan], errors="coerce")
if sayisal.notna().any():
    t[kalan] = pd.to_datetime(sayisal, unit="D", origin="1899-12-30", errors="coerce")

birlesik["Tarih"] = t

# ------------------------------------------------------------------
# 5) SIRALA
# ------------------------------------------------------------------
birlesik = birlesik.sort_values("Tarih", na_position="last").reset_index(drop=True)

# ------------------------------------------------------------------
# 6) DOĞRULAMA
# ------------------------------------------------------------------
print("\n--- DOĞRULAMA ---")
print("Satır:", len(birlesik), "| Sütun:", len(birlesik.columns))
print("Benzersiz Maç ID:", birlesik["Maç ID"].nunique())
print("Çakışan Maç ID:", birlesik["Maç ID"].duplicated().sum())
print("Boş Tarih:", birlesik["Tarih"].isna().sum())
print("\nYıla göre maç sayısı:")
print(birlesik["Tarih"].dt.year.value_counts().sort_index())

# Çakışan Maç ID varsa tekilleştir
cakisan = birlesik["Maç ID"].duplicated().sum()
if cakisan > 0:
    print(f"\nUYARI: {cakisan} çakışan Maç ID bulundu, ilk kayıt tutuluyor.")
    birlesik = birlesik.drop_duplicates(subset="Maç ID", keep="first").reset_index(drop=True)

# Boş tarih kalan varsa örnek göster
bos = birlesik["Tarih"].isna().sum()
if bos > 0:
    print(f"\nUYARI: {bos} satırda tarih hâlâ boş. İlk 10 ham örnek:")
    print(birlesik.loc[birlesik["Tarih"].isna(), "Tarih"].head(10).tolist())

# ------------------------------------------------------------------
# 7) EXCEL'E YAZ — URL'ler HYPERLINK formülüyle (65.530 sınırı yok)
# ------------------------------------------------------------------
def url_formul(u):
    if pd.isna(u) or str(u).strip() == "":
        return ""
    u = str(u).strip()
    u_esc = u.replace('"', '""')
    return f'=HYPERLINK("{u_esc}", "{u_esc}")'

if "Kaynak URL" in birlesik.columns:
    birlesik["Kaynak URL"] = birlesik["Kaynak URL"].apply(url_formul)

wb = Workbook()
ws = wb.active
ws.title = "Birlesik"

ws.append(list(birlesik.columns))
for cell in ws[1]:
    cell.font = Font(bold=True)

for row in dataframe_to_rows(birlesik, index=False, header=False):
    ws.append(row)

print("\nExcel'e yazılıyor...")
wb.save("birlesik.xlsx")
print("Bitti -> birlesik.xlsx")