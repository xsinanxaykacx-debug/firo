
import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Font
from openpyxl.cell.cell import ILLEGAL_CHARACTERS_RE

# ------------------------------------------------------------------
# 1) DOSYALARI OKU
# ------------------------------------------------------------------

df1 = pd.read_excel("dosya1.xlsx")
df2 = pd.read_excel("dosya2.xlsx")

df1.columns = df1.columns.astype(str).str.strip()
df2.columns = df2.columns.astype(str).str.strip()

if not df1.columns.is_unique:
    raise ValueError("dosya1.xlsx içinde tekrarlanan sütun isimleri var.")

if not df2.columns.is_unique:
    raise ValueError("dosya2.xlsx içinde tekrarlanan sütun isimleri var.")

for col in ["Tarih", "Maç ID"]:
    if col not in df1.columns or col not in df2.columns:
        raise ValueError(f"Her iki dosyada da '{col}' sütunu bulunmalı.")

print("df1:", df1.shape, "| df2:", df2.shape)

# ------------------------------------------------------------------
# 2) SÜTUN FARKLARINI RAPORLA
# ------------------------------------------------------------------

s1 = set(df1.columns)
s2 = set(df2.columns)

ortak = sorted(s1 & s2)
sadece_df1 = sorted(s1 - s2)
sadece_df2 = sorted(s2 - s1)

print("\n--- SÜTUN ANALİZİ ---")
print("Ortak:", len(ortak))
print("Sadece df1:", len(sadece_df1))
print("Sadece df2:", len(sadece_df2))
print("Beklenen toplam sütun:", len(s1 | s2))

# ------------------------------------------------------------------
# 3) ALT ALTA BİRLEŞTİR
# ------------------------------------------------------------------

birlesik = pd.concat(
    [df1, df2],
    ignore_index=True,
    sort=False
)

birlesik["_OrijinalIndex"] = birlesik.index

# Önce df2 sütun sırası, sonra sadece df1 sütunları
sira = list(df2.columns) + [
    c for c in df1.columns if c not in s2
]

birlesik = birlesik[sira + ["_OrijinalIndex"]]

print("\nBirleşen toplam satır:", len(birlesik))

# ------------------------------------------------------------------
# 4) TARİHLERİ DÜZELT
# ------------------------------------------------------------------

ham_tarih = birlesik["Tarih"].copy()
tarih_metni = ham_tarih.astype("string").str.strip()

t = pd.Series(
    pd.NaT,
    index=birlesik.index,
    dtype="datetime64[ns]"
)

# Excel seri numaraları
sayisal = pd.to_numeric(tarih_metni, errors="coerce")

excel_serisi = (
    sayisal.notna()
    & sayisal.between(1, 100000)
)

t.loc[excel_serisi] = pd.to_datetime(
    sayisal.loc[excel_serisi],
    unit="D",
    origin="1899-12-30",
    errors="coerce"
)

# gg-aa-yyyy
kalan = t.isna() & ~excel_serisi

t.loc[kalan] = pd.to_datetime(
    tarih_metni.loc[kalan],
    format="%d-%m-%Y",
    errors="coerce"
)

# gg-aa-yyyy ss:dd
kalan = t.isna() & ~excel_serisi

t.loc[kalan] = pd.to_datetime(
    tarih_metni.loc[kalan],
    format="%d-%m-%Y %H:%M",
    errors="coerce"
)

# Genel tarih parser
kalan = t.isna() & ~excel_serisi

t.loc[kalan] = pd.to_datetime(
    tarih_metni.loc[kalan],
    errors="coerce",
    dayfirst=True
)

birlesik["Tarih"] = t

print("\n--- TARİH ANALİZİ ---")
print("Başarılı:", t.notna().sum())
print("Başarısız:", t.isna().sum())

# ------------------------------------------------------------------
# 5) TARİHE GÖRE SIRALA
# ------------------------------------------------------------------

birlesik = birlesik.sort_values(
    "Tarih",
    ascending=True,
    na_position="last"
).reset_index(drop=True)

# ------------------------------------------------------------------
# 6) MAÇ ID KONTROLÜ VE TEKİLLEŞTİRME
# ------------------------------------------------------------------

mac_id = birlesik["Maç ID"]

bos_id = (
    mac_id.isna()
    | mac_id.astype("string").str.strip().eq("")
)

tekrar = (
    ~bos_id
    & mac_id.duplicated(keep="first")
)

print("\n--- MAÇ ID DOĞRULAMA ---")
print("Toplam satır:", len(birlesik))
print("Benzersiz Maç ID:", mac_id[~bos_id].nunique())
print("Boş Maç ID:", bos_id.sum())
print("Çakışan Maç ID:", tekrar.sum())

if tekrar.any():
    print("Tekrarlanan ID kayıtları siliniyor; ilk kayıt tutuluyor.")

    birlesik = birlesik.loc[
        ~tekrar
    ].reset_index(drop=True)

# ------------------------------------------------------------------
# 7) TARİH HATALARINI RAPORLA
# ------------------------------------------------------------------

bos_tarih = birlesik["Tarih"].isna()

print("\n--- TARİH DOĞRULAMA ---")
print("Boş tarih:", bos_tarih.sum())

if bos_tarih.any():
    print("\nTarihi dönüştürülemeyen ilk 10 kayıt:")

    print(
        birlesik.loc[
            bos_tarih,
            ["_OrijinalIndex"]
        ].assign(
            Ham_Tarih=lambda x:
                x["_OrijinalIndex"].map(ham_tarih)
        ).head(10)
    )

# ------------------------------------------------------------------
# 8) YILA GÖRE MAÇ SAYISI
# ------------------------------------------------------------------

print("\n--- YILA GÖRE MAÇ SAYISI ---")

print(
    birlesik["Tarih"]
    .dt.year
    .value_counts()
    .sort_index()
)

# ------------------------------------------------------------------
# 9) SON VERİ KONTROLÜ
# ------------------------------------------------------------------

birlesik.drop(
    columns="_OrijinalIndex",
    inplace=True
)

print("\n--- SONUÇ KONTROLÜ ---")
print("Satır:", len(birlesik))
print("Sütun:", len(birlesik.columns))
print("Beklenen sütun:", len(s1 | s2))

assert len(birlesik.columns) == len(s1 | s2)

# Excel satır sınırı: 1.048.576
if len(birlesik) > 1048575:
    raise ValueError(
        "Excel'in tek sayfa satır sınırı aşıldı. "
        "Veriyi birden fazla sayfaya bölmek gerekiyor."
    )

# ------------------------------------------------------------------
# 10) EXCEL'E YAZ
# ------------------------------------------------------------------

wb = Workbook(write_only=True)
ws = wb.create_sheet("Birlesik")

# Başlıklar
basliklar = list(birlesik.columns)
ws.append(basliklar)

# Başlık biçimi
for cell in ws[1]:
    cell.font = Font(bold=True)

# Tarih sütunu
tarih_index = birlesik.columns.get_loc("Tarih")

# Verileri aktar
for row in birlesik.itertuples(index=False, name=None):

    temiz_row = []

    for value in row:

        if pd.isna(value):
            temiz_row.append(None)

        elif isinstance(value, str):
            temiz_row.append(
                ILLEGAL_CHARACTERS_RE.sub("", value)
            )

        elif hasattr(value, "item"):
            temiz_row.append(value.item())

        else:
            temiz_row.append(value)

    ws.append(temiz_row)

# ------------------------------------------------------------------
# 11) KAYDET
# ------------------------------------------------------------------

print("\nExcel'e yazılıyor...")

wb.save("birlesik.xlsx")

print("\n================================")
print("İŞLEM TAMAMLANDI")
print("Dosya: birlesik.xlsx")
print("Toplam maç:", len(birlesik))
print("Toplam sütun:", len(birlesik.columns))
print("URL: Normal metin")
print("Hyperlink: Kullanılmadı")
print("================================")
