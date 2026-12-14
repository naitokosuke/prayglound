# 型エラーを 1 つ入れてある。python3 では動くが、ty check は止める
# エディタで answer に重ねると、文字列のままなのが分かる。int(answer) にすると通る
def greet(name: str, count: int) -> str:
    return f"{name} さん、{count} 回目のこんにちは"


answer = "3"
count: int = answer
print(greet("Python", count))
