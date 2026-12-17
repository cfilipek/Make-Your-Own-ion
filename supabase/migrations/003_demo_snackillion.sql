-- Read-only demonstration game: Snackillion
begin;

do $$
declare
  v_game uuid;
  v_prompt uuid;
  v_answer uuid;
  v_vid uuid;
  p jsonb;
  a jsonb;
  al text;
  p_pos int := 0;
  a_pos int;
  v_data jsonb := $json$[
    {"q": "Name a crunchy snack that comes in a bag.", "c": "Crunch", "h": "Think chip aisle.", "a": [
      ["Potato chips", "common", ["chips", "potato chip", "crisps"]],
      ["Pretzels", "uncommon", ["pretzel"]],
      ["Popcorn", "uncommon", []],
      ["Tortilla chips", "rare", ["tortilla chip", "corn chips"]],
      ["Cheese puffs", "epic", ["cheese puff", "cheese curls"]],
      ["Pork rinds", "legendary", ["chicharrones", "pork rind"]]
    ]},
    {"q": "Name a fruit that is commonly red.", "c": "Fruit", "h": "It grows on trees, bushes or vines.", "a": [
      ["Apple", "common", ["apples", "red apple"]],
      ["Strawberry", "uncommon", ["strawberries"]],
      ["Cherry", "rare", ["cherries"]],
      ["Raspberry", "epic", ["raspberries"]],
      ["Pomegranate", "epic", []],
      ["Red currant", "legendary", ["redcurrant", "red currants"]]
    ]},
    {"q": "Name a topping you might put on a pizza.", "c": "Savory", "h": "Meat, veggie or fruit all count.", "a": [
      ["Pepperoni", "common", []],
      ["Mushrooms", "uncommon", ["mushroom"]],
      ["Sausage", "rare", []],
      ["Olives", "epic", ["olive", "black olives"]],
      ["Pineapple", "epic", []],
      ["Anchovies", "legendary", ["anchovy"]]
    ]},
    {"q": "Name a flavor of ice cream.", "c": "Frozen", "h": "Scoop it, cone it, sundae it.", "a": [
      ["Chocolate", "common", []],
      ["Vanilla", "common", []],
      ["Strawberry", "uncommon", []],
      ["Mint chocolate chip", "rare", ["mint chip", "mint choc chip"]],
      ["Rocky road", "epic", []],
      ["Pistachio", "legendary", []]
    ]},
    {"q": "Name a food that is commonly served on a stick.", "c": "Fair food", "h": "Picture a county fair.", "a": [
      ["Corn dog", "common", ["corndog", "corn dogs"]],
      ["Popsicle", "uncommon", ["ice pop", "ice lolly", "popsicles"]],
      ["Lollipop", "uncommon", ["lollipops", "sucker"]],
      ["Kebab", "rare", ["kabob", "kebob", "shish kebab"]],
      ["Cake pop", "epic", ["cake pops"]],
      ["Candy apple", "legendary", ["caramel apple", "toffee apple"]]
    ]},
    {"q": "Name a dip for chips or veggies.", "c": "Dips", "h": "Scoop-worthy.", "a": [
      ["Salsa", "common", []],
      ["Guacamole", "uncommon", ["guac"]],
      ["Ranch", "uncommon", ["ranch dressing"]],
      ["Hummus", "rare", ["houmous", "hummous"]],
      ["Queso", "epic", ["cheese dip"]],
      ["Tzatziki", "legendary", []]
    ]},
    {"q": "Name a sweet treat you might find at a bakery.", "c": "Bakery", "h": "Fresh from the oven.", "a": [
      ["Cookie", "common", ["cookies"]],
      ["Donut", "common", ["doughnut", "donuts", "doughnuts"]],
      ["Cupcake", "uncommon", ["cupcakes"]],
      ["Brownie", "uncommon", ["brownies"]],
      ["Croissant", "rare", ["croissants"]],
      ["Eclair", "epic", ["eclairs"]],
      ["Macaron", "legendary", ["macarons"]]
    ]}
  ]$json$::jsonb;
begin
  if exists (select 1 from public.games where is_demo and title = 'Snackillion') then
    return;
  end if;

  insert into public.games (is_demo, title, status, creator_name, theme, tagline, icon)
  values (true, 'Snackillion', 'draft', 'Maker Academy', 'food', 'Snack smarter. Score bigger.', '🍿')
  returning id into v_game;

  insert into public.game_drafts (game_id, concept, design, design_confirmed) values (
    v_game,
    jsonb_build_object(
      'title', 'Snackillion',
      'tagline', 'Snack smarter. Score bigger.',
      'topic', 'Snacks and treats',
      'audience', 'Hungry high schoolers',
      'description', 'Fill your shopping cart by naming snacks. The rarer the snack, the more crumbs you collect.',
      'changes', 'Swapped the ocean dive for a trip down the snack aisle, and creatures for snacks.',
      'appeal', 'Everyone has a favorite snack, so every player can jump in and argue about rarity.'
    ),
    jsonb_build_object(
      'preset', 'food',
      'primary', '#F59E0B',
      'secondary', '#F472B6',
      'background', '#1F1235',
      'icon', '🍿',
      'environment', 'Snack aisle',
      'progression', 'collecting',
      'avatar', '🛒',
      'scoringUnit', 'crumbs',
      'tiers', jsonb_build_array('Snack Sampler', 'Munch Maker', 'Flavor Finder', 'Crunch Captain', 'Legendary Snacker')
    ),
    true
  );

  for p in select value from jsonb_array_elements(v_data) loop
    insert into public.prompts (game_id, position, question, category, hint)
    values (v_game, p_pos, p->>'q', p->>'c', p->>'h')
    returning id into v_prompt;
    a_pos := 0;
    for a in select value from jsonb_array_elements(p->'a') loop
      insert into public.accepted_answers (prompt_id, position, answer, normalized, rarity)
      values (v_prompt, a_pos, a->>0, lower(a->>0), a->>1)
      returning id into v_answer;
      for al in select value from jsonb_array_elements_text(a->2) loop
        insert into public.answer_aliases (answer_id, alias, normalized) values (v_answer, al, lower(al));
      end loop;
      a_pos := a_pos + 1;
    end loop;
    p_pos := p_pos + 1;
  end loop;

  insert into public.game_versions (game_id, version, snapshot)
  values (v_game, 1, public.build_game_snapshot(v_game))
  returning id into v_vid;

  update public.games
     set status = 'published', published_version_id = v_vid, slug = 'snackillion',
         published_at = now(), featured = true
   where id = v_game;
end;
$$;

commit;
