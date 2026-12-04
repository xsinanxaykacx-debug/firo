import pandas as pd
df = pd.read_excel("birlesik.xlsx")
df.to_csv("birlesik.csv", index=False, encoding="utf-8-sig")
print("Satır:", len(df), "| Sütun:", len(df.columns))