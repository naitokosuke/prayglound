Circle = Data.define(:radius)
Rect = Data.define(:width, :height)
Triangle = Data.define(:base, :height)

def area(shape)
  case shape
  in Circle(radius:) then (radius**2 * Math::PI).round(2)
  in Rect(width:, height:) if width == height then width**2
  in Rect(width:, height:) then width * height
  in Triangle(base:, height:) then base * height / 2.0
  end
end

shapes = [
  Circle.new(radius: 1),
  Rect.new(width: 3, height: 3),
  Rect.new(width: 2, height: 5),
  Triangle.new(base: 4, height: 3),
]

shapes.each do |shape|
  puts "#{shape.class.name.ljust(8)} #{area(shape)}"
end
puts "largest: #{shapes.max_by { |shape| area(shape) }.class.name}"
