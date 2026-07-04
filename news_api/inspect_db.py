import sqlite3

conn = sqlite3.connect("news.db")
cursor = conn.cursor()

cursor.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = [row[0] for row in cursor.fetchall()]
print("Таблицы:", tables)

for table in tables:
    print(f"\n{'='*40}")
    print(f"Таблица: {table}")
    print('='*40)
    cursor.execute(f"SELECT * FROM {table}")
    rows = cursor.fetchall()

    cols = [desc[0] for desc in cursor.description]
    print(" | ".join(cols))
    print("-"*40)
    for row in rows:
        print(" | ".join(str(v) for v in row))

conn.close()
