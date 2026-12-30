local function primes()
  return coroutine.wrap(function()
    local found = {}
    local n = 2
    while true do
      local is_prime = true
      for _, p in ipairs(found) do
        if p * p > n then
          break
        end
        if n % p == 0 then
          is_prime = false
          break
        end
      end
      if is_prime then
        found[#found + 1] = n
        coroutine.yield(n)
      end
      n = n + 1
    end
  end)
end

local function take(count, generator)
  local items = {}
  for value in generator do
    items[#items + 1] = value
    if #items == count then
      break
    end
  end
  return items
end

local first = take(10, primes())
print(table.concat(first, " "))

local sum = 0
for _, p in ipairs(first) do
  sum = sum + p
end
print("sum: " .. sum)
