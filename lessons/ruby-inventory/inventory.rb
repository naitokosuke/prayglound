require "yaml"

Item = Struct.new(:name, :category, :price, :count, keyword_init: true) do
  def value = price * count
end

rows = YAML.load_file(ARGV.fetch(0), symbolize_names: true)
items = rows.map { |row| Item.new(**row) }

items.group_by(&:category).each do |category, group|
  names = group.map(&:name).join("、")
  puts "#{category}: #{group.sum(&:value)} 円 (#{names})"
end
puts "total: #{items.sum(&:value)}"
