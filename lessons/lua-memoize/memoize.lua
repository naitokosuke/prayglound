local function memoize(fn)
  local cache = {}
  return function(n)
    local hit = cache[n]
    if hit == nil then
      hit = fn(n)
      cache[n] = hit
    end
    return hit
  end
end

local calls = 0
local fib
fib = memoize(function(n)
  calls = calls + 1
  if n < 2 then
    return n
  end
  return fib(n - 1) + fib(n - 2)
end)

for _, n in ipairs({ 10, 30, 80 }) do
  print(string.format("fib(%d) = %d", n, fib(n)))
end
print("calls: " .. calls)
