import pandas as pd
from openpyxl import Workbook
from openpyxl.utils.dataframe import dataframe_to_rows
from openpyxl.styles import Font

# ------------------------------------------------------------------
# 1) DOSYALARI OKU
# ------------------------------------------------------------------
df1 = pd.read_excel("dosya1.xlsx")   # 230 sütun
df2 = pd.read_excel("dosya2.xlsx")   # 311 sütun

# Başlıklardaki gizli boşlukları temizle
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
# 4) TARİHİ DÜZENLE VE SIRALA
# ------------------------------------------------------------------
birlesik["Tarih"] = pd.to_datetime(birlesik["Tarih"], errors="coerce")
birlesik = birlesik.sort_values("Tarih").reset_index(drop=True)

# ------------------------------------------------------------------
# 5) DOĞRULAMA
# ------------------------------------------------------------------
print("\n--- DOĞRULAMA ---")
print("Satır:", len(birlesik), "| Sütun:", len(birlesik.columns))
print("Benzersiz Maç ID:", birlesik["Maç ID"].nunique())
print("Çakışan Maç ID:", birlesik["Maç ID"].duplicated().sum())
print("Boş Tarih:", birlesik["Tarih"].isna().sum())
print("\nYıla göre maç sayısı:")
print(birlesik["Tarih"].dt.year.value_counts().sort_index())

# Çakışan Maç ID varsa tekilleştir (genelde 0 olmalı)
cakisan = birlesik["Maç ID"].duplicated().sum()
if cakisan > 0:
    print(f"\nUYARI: {cakisan} çakışan Maç ID bulundu, ilk kayıt tutuluyor.")
    birlesik = birlesik.drop_duplicates(subset="Maç ID", keep="first").reset_index(drop=True)

# ------------------------------------------------------------------
# 6) EXCEL'E YAZ — URL'leri HYPERLINK formülüyle yaz (65.530 sınırı yok)
# ------------------------------------------------------------------
# Kaynak URL sütununu formüle çevir (tıklanabilir kalır, sınıra takılmaz)
def url_formul(u):
    if pd.isna(u) or str(u).strip() == "":
        return ""
    u = str(u).strip()
    # Formülde çift tırnak kaçışı
    u_esc = u.replace('"', '""')
    return f'=HYPERLINK("{u_esc}", "{u_esc}")'

if "Kaynak URL" in birlesik.columns:
    birlesik["Kaynak URL"] = birlesik["Kaynak URL"].apply(url_formul)

# openpyxl ile yaz (formüller olduğu gibi string olarak yazılır)
wb = Workbook()
ws = wb.active
ws.title = "Birlesik"

# Başlık satırı
ws.append(list(birlesik.columns))
for cell in ws[1]:
    cell.font = Font(bold=True)

# Veri satırları
for row in dataframe_to_rows(birlesik, index=False, header=False):
    ws.append(row)

print("\nExcel'e yazılıyor...")
wb.save("birlesik.xlsx")
print("Bitti -> birlesik.xlsx")