import hashlib
import json
import sqlite3
import sys
from decimal import Decimal

# 浮動小数点では 1.10 + 0.55 * 2 + 1.10 がずれる。金額は Decimal で数える
with open(sys.argv[1], encoding="utf-8") as f:
    orders = json.load(f)

db = sqlite3.connect(":memory:")
db.execute("create table orders (item text, price text, quantity integer)")
db.executemany("insert into orders values (:item, :price, :quantity)", orders)

total = Decimal(0)
for item, price, quantity in db.execute(
    "select item, price, sum(quantity) from orders group by item, price order by item"
):
    subtotal = Decimal(price) * quantity
    total += subtotal
    print(f"{item:8} x{quantity} {subtotal}")

print("float:", sum(float(o["price"]) * o["quantity"] for o in orders))
print("receipt:", hashlib.sha256(str(total).encode()).hexdigest()[:12])
print(f"total: {total}")
