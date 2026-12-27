#!/bin/sh
# Basic foods from the public USDA FoodData Central (survey foods with household portions). The demo key allows about ten requests an hour.
cd "$(dirname "$0")/raw" || exit 1
i=0
while read -r q; do
  i=$((i+1)); grep -q "\"foods\"" "q$i.json" 2>/dev/null && continue
  curl -s -m 50 -G "https://api.nal.usda.gov/fdc/v1/foods/search" --data-urlencode "query=$q" --data-urlencode "dataType=Survey (FNDDS)" -d pageSize=200 -d "api_key=${USDA_KEY:-DEMO_KEY}" -o "q$i.json"; sleep 2
done <<'Q'
apple banana orange grapes strawberries blueberries mango pineapple watermelon peach pear avocado melon cherries kiwi lemon raisins grapefruit plum raspberries
broccoli carrots spinach lettuce tomatoes onion pepper cucumber potato corn peas mushrooms cauliflower asparagus zucchini cabbage kale celery salad beans
chicken breast thigh wing turkey beef steak ground pork chop ham bacon sausage lamb meatballs roast ribs hot dog
salmon tuna shrimp tilapia cod crab egg omelet tofu lentils chickpeas hummus peanut butter almonds walnuts cashews pecans seeds
milk yogurt cheese cheddar mozzarella cottage cream butter margarine oil mayonnaise ketchup mustard dressing sauce honey sugar syrup jam
rice pasta spaghetti noodles bread bagel tortilla oatmeal cereal quinoa pancake waffle muffin croissant crackers roll biscuit
pizza burger hamburger cheeseburger sandwich taco burrito fries nuggets soup chili macaroni lasagna sushi curry quesadilla nachos wrap stew
coffee tea juice soda cola beer wine smoothie shake lemonade cocktail water energy drink latte liquor
cookie cake chocolate candy ice cream donut brownie pie chips popcorn pretzels granola protein bar pudding cheesecake
Q

