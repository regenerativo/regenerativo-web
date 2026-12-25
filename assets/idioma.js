/* regenerativo · idioma de la web (español / inglés)
   El español es el original. En inglés se traduce el texto de la página al cargar, antes de las animaciones.
   La elección se recuerda en el dispositivo. Para traducir un texto nuevo: agregarlo en EN (español exacto → inglés).
   Lo que no esté en el diccionario se queda en español (nombres de proyectos, ciudades, correos…). */
(function () {
  var d = document, CLAVE = 'reg-idioma';
  var q = /[?&]lang=(en|es)\b/.exec(location.search);
  var idioma = q ? q[1] : (function () { try { return localStorage.getItem(CLAVE); } catch (e) { return null; } })() || 'es';
  if (q) { try { localStorage.setItem(CLAVE, idioma); } catch (e) {} }

  var EN = {
    // Menú, pie y elementos comunes
    'Encargos': 'Commissions', 'Encargo': 'Commission', 'About': 'About', 'Contacto': 'Contact', 'Menú': 'Menu', 'Menú principal': 'Main menu',
    'Abrir menú': 'Open menu', 'regenerativo, inicio': 'regenerativo, home', 'Redes': 'Social', 'Correo': 'Email', 'Pie de página': 'Footer',
    'Por regenerativo': 'By regenerativo', 'Por': 'By', 'Portal de encargos': 'Client portal', 'Escríbenos': 'Write to us',
    'No intervenimos, regeneramos.': 'We don’t intervene, we regenerate.', 'NO INTERVENIMOS, REGENERAMOS.': 'WE DON’T INTERVENE, WE REGENERATE.',
    'No intervenimos,': 'We don’t intervene,', 'regeneramos.': 'we regenerate.',
    'Una práctica creativa que piensa desde la naturaleza.': 'A creative practice that thinks from nature.',
    'regenerativo es una práctica creativa que piensa desde la naturaleza.': 'regenerativo is a creative practice that thinks from nature.',
    'regenerativo es una práctica creativa que piensa desde la naturaleza. No intervenimos, regeneramos.': 'regenerativo is a creative practice that thinks from nature. We don’t intervene, we regenerate.',
    'regenerativo · práctica creativa · No intervenimos, regeneramos': 'regenerativo · creative practice · We don’t intervene, we regenerate',
    'Hablemos de tu lugar': 'Let’s talk about your place', 'Hablemos de tu lugar.': 'Let’s talk about your place.',
    'Diseñemos juntos lo que tu lugar puede llegar a ser.': 'Let’s design together what your place can become.',
    'Ver todos': 'See all', 'SIGUIENTE': 'NEXT', 'Imagen anterior': 'Previous image', 'Imagen siguiente': 'Next image', 'Cerrar': 'Close',
    'Próximamente': 'Coming soon', 'En curso': 'In progress', 'Todos': 'All', 'Todo': 'All',
    'Residencial': 'Residential', 'Comercial': 'Commercial', 'Corporativo': 'Corporate', 'Oficinas': 'Offices',
    'Filtrar por tipo': 'Filter by type', 'Encargo en desarrollo, se publicará próximamente': 'Commission in progress, to be published soon',

    // Inicio
    'Antes de trazar, leemos el lugar.': 'Before we draw, we read the place.',
    'Una práctica regenerativa.': 'A regenerative practice.',
    'Lo que diseñamos, lo que construimos y lo que pensamos en el camino.': 'What we design, what we build and what we think along the way.',
    'PUBLICACIONES': 'JOURNAL', 'Estudio': 'Studio', 'ÍNDICE': 'INDEX', 'Manifiesto': 'Manifesto',
    'Bajar a las publicaciones': 'Scroll down to the journal', 'Filtrar las publicaciones': 'Filter the journal', 'Ver esta publicación en Instagram': 'See this post on Instagram',
    'Diseñado para el reencuentro': 'Designed for coming back together',
    'En Ciento dos el centro común es la cocina abierta…': 'In Ciento dos the shared centre is the open kitchen…',
    'Ciento dos: isla verde de la cocina abierta frente a la sala': 'Ciento dos: green island of the open kitchen facing the living room',
    'Casa t': 'Casa t',
    'Finca Trinidad es un master plan de 2,9 hectáreas en Sotaquirá, Boyacá…': 'Finca Trinidad is a 2.9-hectare master plan in Sotaquirá, Boyacá…',
    'Lo que se queda': 'What stays',
    'Diseñar es decidir qué se queda. Antes de agregar, observamos lo que ya…': 'To design is to decide what stays. Before adding, we observe what is already…',
    'Leer el lugar': 'Reading the place',
    'Antes de trazar, leemos el lugar. El lugar ya sabe lo que necesita…': 'Before we draw, we read the place. The place already knows what it needs…',
    'Para quién diseñamos': 'Who we design for',
    'Para quienes van a construir o transformar un lugar. Para quienes…': 'For those about to build or transform a place. For those who…',
    'Diseñamos desde la naturaleza, no como referencia, sino como principio.': 'We design from nature, not as a reference, but as a principle.',
    'Entendemos el todo como un sistema vivo y respondemos con…': 'We understand the whole as a living system and respond with…',
    'Somos regenerativo': 'We are regenerativo',
    'regenerativo nació de una idea simple: que un lugar puede quedar…': 'regenerativo was born from a simple idea: that a place can be left…',
    'Casa t: dibujo axonométrico de los volúmenes bajos sobre la pendiente': 'Casa t: axonometric drawing of the low volumes on the slope',
    'Cortina de lino con la luz de la tarde': 'Linen curtain in the afternoon light',
    'Rollo de papel y lápiz sobre la mesa de dibujo': 'Roll of paper and pencil on the drawing table',
    'Reforma Ciento dos: hall con muebles de madera clara e isla verde': 'Reforma Ciento dos: hall with light wood furniture and a green island',
    'Burbujas translúcidas sobre fondo claro': 'Translucent bubbles on a light background',
    'Logo de regenerativo con el isotipo sobre la luz de la tarde en un piso de madera': 'regenerativo logo with the symbol in the afternoon light on a wooden floor',
    'Andrés Pardo entre árboles': 'Andrés Pardo among trees',
    'TOGETHER IS MORE.': 'TOGETHER IS MORE.', 'ANTES DE TRAZAR, LEEMOS EL LUGAR.': 'BEFORE WE DRAW, WE READ THE PLACE.', 'SOMOS REGENERATIVO.': 'WE ARE REGENERATIVO.',

    // Encargos
    'Encargos · regenerativo': 'Commissions · regenerativo',
    'Lugares residenciales, comerciales y corporativos. Cada uno empezó leyendo lo que ya estaba ahí.': 'Residential, commercial and corporate places. Each one began by reading what was already there.',
    'Lo que hemos diseñado, lugar por lugar. Encargos residenciales, comerciales y corporativos de regenerativo.': 'What we have designed, place by place. Residential, commercial and corporate commissions by regenerativo.',
    'Ciento dos: hall con muebles de madera clara e isla verde': 'Ciento dos: hall with light wood furniture and a green island',
    'T-Hub: gerencia Benny en madera clara': 'T-Hub: Benny’s office in light wood',
    'Latitud 21: concepto en vidrio sobre fondo azul': 'Latitud 21: glass concept on a blue background',
    'Topara Concept Store: portal de madera y textura mineral': 'Topara Concept Store: wooden portal and mineral texture',
    'Totto Topara Flagship Store: entrada bajo la fachada verde de Totto': 'Totto Topara Flagship Store: entrance under Totto’s green façade',
    'Studio Aira Ultra: cocina en verde y madera': 'Studio Aira Ultra: kitchen in green and wood',

    // About
    'About · regenerativo': 'About · regenerativo',
    'Diseñamos desde la naturaleza, no como referencia sino como principio. Entendemos el todo como un sistema vivo y respondemos con precisión a cada contexto.': 'We design from nature, not as a reference but as a principle. We understand the whole as a living system and respond precisely to each context.',
    'Diseñamos desde la naturaleza, no como referencia sino como principio. Conoce nuestra herramienta, lo que hacemos y el equipo detrás de regenerativo.': 'We design from nature, not as a reference but as a principle. Discover our tool, what we do and the team behind regenerativo.',
    'Génesis 1.27': 'Genesis 1.27', 'Eclesiastés 4.9-12': 'Ecclesiastes 4.9-12',
    'Juntos es más.': 'Together is more.',
    'Creemos en lo colectivo: cada proyecto se hace con quienes lo habitan, con quienes lo materializan y con el lugar que lo recibe.': 'We believe in the collective: every project is made with those who inhabit it, those who build it and the place that receives it.',
    'NUESTRA HERRAMIENTA': 'OUR TOOL', 'Matriz de Biomímesis Regenerativa': 'Regenerative Biomimicry Matrix',
    'Una guía propia para analizar las relaciones, los flujos y los comportamientos de cada lugar, y desde ahí proponer soluciones funcionales, sostenibles y coherentes con su contexto.': 'Our own guide to analyse the relationships, flows and behaviours of each place, and from there propose solutions that are functional, sustainable and coherent with their context.',
    'Es la forma en que la naturaleza resuelve: nada sobra, todo se relaciona.': 'It is the way nature solves things: nothing is left over, everything is related.',
    'Relaciones': 'Relationships', 'Flujos': 'Flows', 'Comportamientos': 'Behaviours', 'Soluciones': 'Regenerative', 'regenerativas': 'solutions',
    'Diagrama: relaciones, flujos y comportamientos se cruzan en soluciones regenerativas': 'Diagram: relationships, flows and behaviours meet in regenerative solutions',
    'Diagrama: tres cruces se vuelven relaciones, flujos y comportamientos, que se cruzan en soluciones regenerativas': 'Diagram: three crosses become relationships, flows and behaviours, which meet in regenerative solutions',
    'Lo que imaginamos, lo construimos.': 'What we imagine, we build.', 'Para nosotros diseñar y construir son un mismo gesto: cuidamos el lugar en el papel y en la obra.': 'For us, designing and building are one gesture: we care for the place on paper and on site.',
    'Remoto o in situ': 'Remote or on site',
    'ESCALAS': 'SCALES', 'Del territorio al objeto.': 'From territory to object.',
    'Urbanismo': 'Urban planning', 'Paisaje': 'Landscape', 'Arquitectura': 'Architecture', 'Interiorismo': 'Interior design', 'Producto': 'Product', 'Experiencia': 'Experience',
    'Ordenamos territorios a partir de sus flujos de agua, movilidad y vida. Master plans y desarrollos con usos y espacio público que devuelven al territorio más de lo que toman.': 'We shape territories from their flows of water, movement and life. Master plans and developments with uses and public space that give back to the territory more than they take.',
    'El paisaje como sistema vivo: agua, suelo, vegetación y clima que conectan la arquitectura con su territorio y devuelven biodiversidad al lugar.': 'Landscape as a living system: water, soil, vegetation and climate that connect architecture with its territory and bring biodiversity back to the place.',
    'Obra nueva y reformas proyectadas desde el comportamiento del sitio, su luz, su clima y su suelo, hasta verlas levantarse en obra.': 'New buildings and renovations designed from the behaviour of the site, its light, its climate and its soil, until we see them rise on site.',
    'Vivienda, comercio, oficinas y hospitalidad. Distribución, materia, luz y mobiliario compuestos como un solo sistema, pensado para el bienestar de quien habita el espacio.': 'Homes, retail, offices and hospitality. Layout, material, light and furniture composed as a single system, designed for the wellbeing of those who inhabit the space.',
    'Muebles y objetos a medida que pertenecen a un lugar, concebidos desde su origen material y su ciclo de vida, del boceto al taller.': 'Custom furniture and objects that belong to a place, conceived from their material origin and their life cycle, from sketch to workshop.',
    'Concepto, narrativa e identidad de un espacio o una marca, para que cada encuentro con el lugar tenga sentido.': 'Concept, narrative and identity for a space or a brand, so that every encounter with the place has meaning.',
    'EQUIPO': 'TEAM', 'Founder': 'Founder', 'Creativo': 'Creative', 'Asociado': 'Partner', 'Artista': 'Artist', 'Arquitecto urbanista': 'Architect and urban planner', 'Arquitecto': 'Architect',
    'Andrés Pardo sonriendo en una terraza rodeada de árboles': 'Andrés Pardo smiling on a terrace surrounded by trees',
    'Wildeman Cárdenas en una terraza frente a un palacio de piedra': 'Wildeman Cárdenas on a terrace in front of a stone palace',

    // Contacto
    'Contacto · regenerativo': 'Contact · regenerativo',
    'Hablemos de tu lugar. Escríbenos para agendar una primera conversación con regenerativo.': 'Let’s talk about your place. Write to us to schedule a first conversation with regenerativo.',
    'Cuéntanos qué tienes en mente. Te respondemos para agendar una primera conversación.': 'Tell us what you have in mind. We’ll reply to schedule a first conversation.',
    'Gracias. Ya recibimos tu mensaje.': 'Thank you. We have received your message.', 'Te escribiremos pronto a tu correo.': 'We’ll write to you soon by email.',
    'Enviar otro mensaje': 'Send another message', '¿QUÉ NECESITAS?': 'WHAT DO YOU NEED?', 'Otro': 'Other', 'MODALIDAD': 'FORMAT',
    'Remoto': 'Remote', 'In situ': 'On site', 'Nombre': 'Name', 'Ciudad - País': 'City - Country', 'Teléfono (opcional)': 'Phone (optional)',
    'Cuéntanos qué tienes en mente': 'Tell us what you have in mind', 'Sitio web': 'Website', 'Enviar mensaje': 'Send message', 'Enviando…': 'Sending…',
    'Escribe tu nombre.': 'Please write your name.', 'Escribe un correo válido, por ejemplo nombre@dominio.com.': 'Please enter a valid email, for example name@domain.com.',
    'Escribe tu ciudad y país.': 'Please write your city and country.', 'Cuéntanos un poco más (al menos 10 caracteres).': 'Tell us a little more (at least 10 characters).',
    'Elige al menos una opción.': 'Choose at least one option.', 'Elige una modalidad.': 'Choose a format.', 'No pudimos enviar tu mensaje.': 'We couldn’t send your message.',
    'No pudimos conectarnos para enviar tu mensaje. Revisa tu conexión e inténtalo de nuevo.': 'We couldn’t connect to send your message. Check your connection and try again.',
    'Si el problema sigue, escríbenos a info@regenerativo.co.': 'If the problem continues, write to us at info@regenerativo.co.',

    // Fichas de encargos (comunes)
    'EL LUGAR': 'THE PLACE', 'EL ENCARGO': 'THE COMMISSION', 'EL DISEÑO': 'THE DESIGN', 'FICHA': 'FACT SHEET', 'Tipo': 'Type', 'Ubicación': 'Location',
    'Año': 'Year', 'Área': 'Area', 'Servicio': 'Service', 'Diseño': 'Design', 'Construcción': 'Construction', 'Cliente': 'Client', 'Asociados': 'Partners',
    'Concepto': 'Concept', 'Tiendas': 'Stores', 'Planta': 'Floor plan', 'Interior': 'Interior', 'Tienda': 'Store', 'Entrada': 'Entrance', 'Vitrina': 'Shop window',
    'Cocina': 'Kitchen', 'Social': 'Living area', 'Comunes': 'Common areas', 'Ropas': 'Laundry', 'Despensa': 'Pantry', 'Terraza': 'Terrace', 'Alcoba': 'Bedroom',
    'Baño': 'Bathroom', 'Baños': 'Bathrooms', 'Baño privado': 'Private bathroom', 'Propuestas': 'Proposals',
    'Apoyo en diseño y construcción': 'Design and construction support', 'Consultoría regenerativo': 'regenerativo consultancy',

    // Reforma Ciento dos
    'Reforma Ciento dos · regenerativo': 'Reforma Ciento dos · regenerativo',
    'Reforma Ciento dos: un apartamento de 147,4 m² en Bogotá donde tres formas de habitar vuelven a encontrarse. Interiorismo por regenerativo.': 'Reforma Ciento dos: a 147.4 m² apartment in Bogotá where three ways of living come together again. Interior design by regenerativo.',
    'Tres formas de habitar, un mismo espacio.': 'Three ways of living, one space.',
    'Una planta en forma de abanico, con la zona social en el centro. Antes de llegar a la intervención exploramos tres propuestas junto a la familia. La elegida abre la cocina hacia el espacio social y reorganiza las alcobas alrededor de un mismo recorrido.': 'A fan-shaped floor plan with the social area at its centre. Before arriving at the intervention we explored three proposals with the family. The chosen one opens the kitchen to the social space and reorganises the bedrooms around a single path.',
    'Lo existente': 'Existing', 'La intervención': 'The intervention', 'Propuesta 01': 'Proposal 01', 'Propuesta 02': 'Proposal 02', 'Propuesta 03': 'Proposal 03',
    'Darle a cada uno su lugar sin perder aquello que los une.': 'Giving each person their place without losing what brings them together.',
    'Reforma Ciento dos es un apartamento de 147,4 m² en Bogotá donde tres formas de habitar debían volver a encontrarse. El reto no era redistribuir el espacio, sino encontrar un lugar para cada uno sin perder lo que la familia comparte.': 'Reforma Ciento dos is a 147.4 m² apartment in Bogotá where three ways of living had to come together again. The challenge was not to redistribute the space, but to find a place for each person without losing what the family shares.',
    'Antes de dibujar, leímos el lugar: por dónde entra la luz, por dónde camina la gente, qué tenía que quedarse. De esa lectura salió un espacio ordenado por la madera, donde los muros guardan, separan y acompañan.': 'Before drawing, we read the place: where the light comes in, where people walk, what had to stay. From that reading came a space ordered by wood, where the walls store, separate and accompany.',
    'TRES FORMAS DE HABITAR': 'THREE WAYS OF LIVING', 'Un mismo espacio, tres maneras de habitarlo.': 'One space, three ways of living in it.',
    'Cada alcoba responde a quien la habita. La madera, la luz y el orden cambian de tono según la persona.': 'Each bedroom responds to whoever lives in it. Wood, light and order change tone according to the person.',
    'Alcoba MI': 'Main bedroom', 'Calma y luz para un nuevo comienzo.': 'Calm and light for a new beginning.', 'Alcoba Alicia': 'Alicia’s bedroom',
    'Orden y equilibrio: luz, blanco y nada que sobre.': 'Order and balance: light, white and nothing to spare.', 'Alcoba Juan': 'Juan’s bedroom', 'Un territorio completamente suyo.': 'A territory entirely his own.',
    'Así imaginamos el espacio antes de construirlo: ambiente por ambiente, la madera, la luz y cada mueble pensado para su lugar. Pronto compartiremos las fotografías de la obra terminada.': 'This is how we imagined the space before building it: room by room, the wood, the light and every piece of furniture designed for its place. We will soon share photographs of the finished work.',
    'Baño WC': 'Guest WC', 'Baño MI': 'Main bathroom', 'Baño Alicia y Juan': 'Alicia and Juan’s bathroom', 'Alcoba MI · clóset': 'Main bedroom · closet',
    'Cocina abierta con isla verde oliva, bancos de madera y muebles en roble': 'Open kitchen with an olive-green island, wooden stools and oak cabinetry',
    'Planta del apartamento antes de la intervención': 'Apartment floor plan before the intervention', 'Planta con la intervención y el mobiliario': 'Floor plan with the intervention and the furniture',

    // Studio Aira Ultra
    'Studio Aira Ultra · regenerativo': 'Studio Aira Ultra · regenerativo',
    'Studio Aira Ultra: un apartamento tipo estudio en Chía donde la cocina, las ropas y el estudio se esconden detrás de muebles de madera. Interiorismo por regenerativo.': 'Studio Aira Ultra: a studio apartment in Chía where the kitchen, the laundry and the study hide behind wooden furniture. Interior design by regenerativo.',
    'Un estudio que se abre y se cierra.': 'A studio that opens and closes.',
    'Un apartamento tipo estudio en Chía, de planta alargada, con una sola fachada hacia la montaña.': 'A studio apartment in Chía with an elongated floor plan and a single façade facing the mountain.',
    'Todo cabe, nada estorba.': 'Everything fits, nothing gets in the way.',
    'La cocina, las ropas, el estudio y el comedor se esconden detrás de muebles de madera. El espacio se abre cuando se usa y se cierra cuando no.': 'The kitchen, the laundry, the study and the dining area hide behind wooden furniture. The space opens when in use and closes when not.',
    'Un solo material, la madera clara, y un acento verde ordenan todo el espacio.': 'A single material, light wood, and a green accent order the whole space.',
    'Estudio y comedor': 'Study and dining area', 'El apartamento': 'The apartment', 'ABIERTO · CERRADO': 'OPEN · CLOSED',
    'Muebles que cambian el espacio según la hora del día.': 'Furniture that changes the space according to the time of day.', 'La cama mira hacia la montaña.': 'The bed faces the mountain.',
    'Clóset y TV': 'Closet and TV', 'Un solo mueble guarda y entretiene.': 'A single piece of furniture stores and entertains.', 'El acceso se esconde en el muro de madera.': 'The entrance is hidden in the wooden wall.',
    'Cocina en verde con mesón de mármol y puertas en madera': 'Green kitchen with a marble countertop and wooden doors', 'Planta del apartamento': 'Apartment floor plan',

    // T-Hub
    'T-Hub · Nalsani · regenerativo': 'T-Hub · Nalsani · regenerativo',
    'T-Hub: oficinas vivas que se mueven al ritmo de las ideas. Gerencias, sala de juntas y baños del piso III de Totto en Bogotá. Interiorismo por regenerativo.': 'T-Hub: living offices that move to the rhythm of ideas. Executive offices, boardroom and bathrooms on Totto’s third floor in Bogotá. Interior design by regenerativo.',
    'Oficinas vivas que se mueven al ritmo de las ideas.': 'Living offices that move to the rhythm of ideas.', 'El corazón creativo de Totto.': 'Totto’s creative heart.',
    'T-Hub es el centro de ideas, personas y tecnología de Totto, en el piso III de sus oficinas en Bogotá. El cliente pidió mobiliario ergonómico y multiuso, espacios que mejoren la comunicación del equipo y lugares cálidos y sostenibles.': 'T-Hub is Totto’s centre for ideas, people and technology, on the third floor of its offices in Bogotá. The client asked for ergonomic, multi-purpose furniture, spaces that improve team communication, and warm, sustainable places.',
    'Sobre una modulación aprobada con el cliente intervenimos cuatro espacios: las gerencias de Benny y Natalie, la sala de juntas y los baños.': 'Working on a module grid approved with the client, we intervened four spaces: Benny’s and Natalie’s offices, the boardroom and the bathrooms.',
    'GERENCIA BENNY': 'BENNY’S OFFICE', 'Gerencia Benny': 'Benny’s office', 'Trabajar y reunirse en el mismo lugar.': 'Working and meeting in the same place.',
    'La gerencia reúne el escritorio y una mesa de reuniones para ocho personas en un solo espacio. Muebles de almacenamiento a la medida con estación de café, muros en madera clara y textura a la cal, detalles en travertino y piso laminado en tono madera natural.': 'The office brings together the desk and a meeting table for eight in a single space. Custom storage with a coffee station, walls in light wood and lime texture, travertine details and laminate flooring in a natural wood tone.',
    'La luz lineal marca el centro de la oficina.': 'Linear light marks the centre of the office.',
    'GERENCIA NATALIE': 'NATALIE’S OFFICE', 'Gerencia Natalie': 'Natalie’s office', 'Líneas limpias, luz que acompaña.': 'Clean lines, light that accompanies.',
    'Una mesa de reuniones para ocho personas, estanterías iluminadas a lo largo del muro y madera clara en muros y muebles.': 'A meeting table for eight, lit shelving along the wall and light wood on walls and furniture.',
    'El piso laminado en tono madera natural y la luz lineal sobre la mesa completan el espacio.': 'Laminate flooring in a natural wood tone and linear light over the table complete the space.',
    'SALA DE JUNTAS': 'BOARDROOM', 'Sala de juntas': 'Boardroom', 'Una mesa para todo el equipo.': 'A table for the whole team.',
    'Una mesa larga en madera con chapilla para catorce personas, pantalla para presentar y estanterías iluminadas. A un costado, una cocina auxiliar con mesón en superficie sinterizada blanca.': 'A long wood-veneer table for fourteen, a presentation screen and lit shelving. To one side, a kitchenette with a white sintered-stone countertop.',
    'La luz lineal acompaña la mesa de punta a punta.': 'Linear light runs the length of the table.',
    'BAÑOS': 'BATHROOMS', 'Color y luz en los espacios de todos los días.': 'Colour and light in everyday spaces.',
    'Baños de hombres y mujeres con muros en textura esgrafiada, un muro en rosa que identifica el espacio, piso y enchapes cerámicos de tono claro y espejos iluminados sobre un mesón continuo. Un baño privado completa el programa.': 'Men’s and women’s bathrooms with sgraffito-textured walls, a pink wall that identifies the space, light-toned ceramic floors and tiling, and lit mirrors over a continuous countertop. A private bathroom completes the programme.',
    'Gerencia Benny: mesa de reuniones, muros en madera clara, obra de arte y luz lineal': 'Benny’s office: meeting table, light wood walls, artwork and linear light',

    // Topara Concept Store
    'Topara Concept Store · regenerativo': 'Topara Concept Store · regenerativo',
    'Topara Concept Store: el formato con el que Topara se lanzó como marca internacional. Cinco tiendas en Colombia, más de 700 m². Consultoría de regenerativo en diseño y construcción.': 'Topara Concept Store: the format with which Topara launched as an international brand. Five stores in Colombia, over 700 m². Design and construction consultancy by regenerativo.',
    'Cinco tiendas, un mismo concepto.': 'Five stores, one concept.', 'Llevar un concepto a cinco lugares distintos sin que pierda su carácter.': 'Taking one concept to five different places without losing its character.',
    'Topara Concept Store es el formato con el que Topara se lanzó como marca internacional en 2024. El concepto fue desarrollado por Gensler y Nalsani; en regenerativo acompañamos el diseño y la construcción para que la idea llegara completa a cada local, junto a Henry Pineda Arquitectos, encargados de la obra.': 'Topara Concept Store is the format with which Topara launched as an international brand in 2024. The concept was developed by Gensler and Nalsani; at regenerativo we supported the design and construction so the idea would arrive complete at each store, together with Henry Pineda Arquitectos, who were in charge of the build.',
    'Cada tienda tenía sus propias medidas, alturas y condiciones. El trabajo fue resolver en cada una el portal de entrada, los muros, la luz y el mobiliario, para que todas se sintieran parte de una misma marca.': 'Each store had its own dimensions, heights and conditions. The work was to resolve the entrance portal, the walls, the light and the furniture in each one, so they would all feel part of the same brand.',
    'LA MATERIA': 'THE MATERIAL', 'Pocos materiales, bien resueltos.': 'Few materials, well resolved.',
    'Muros oscuros con relieve, superficies claras de textura mineral y madera en los marcos. Con estos tres elementos se construye toda la tienda.': 'Dark textured walls, light mineral-textured surfaces and wood in the frames. The whole store is built with these three elements.',
    'El portal': 'The portal', 'La madera enmarca la entrada y acompaña la curva del muro.': 'The wood frames the entrance and follows the curve of the wall.',
    'La textura': 'The texture', 'Un acabado rugoso, cálido al tacto, en muros y columnas.': 'A rough finish, warm to the touch, on walls and columns.',
    'El encuentro': 'The meeting point', 'Donde la madera y la textura se juntan.': 'Where wood and texture come together.',
    'Más de 700 m²': 'Over 700 m²', 'Más de 800 m²': 'Over 800 m²',
    'Portal de madera iluminado en un muro gris con relieve de roca': 'Lit wooden portal in a grey wall with a rock relief',

    // Totto Topara Flagship Store
    'Totto Topara Flagship Store · regenerativo': 'Totto Topara Flagship Store · regenerativo',
    'Totto Topara Flagship Store: la tienda insignia de Totto y Topara en Colombia, más de 800 m² donde las dos marcas comparten espacio. Consultoría de regenerativo en diseño y construcción.': 'Totto Topara Flagship Store: Totto and Topara’s flagship store in Colombia, over 800 m² where the two brands share space. Design and construction consultancy by regenerativo.',
    'Dos marcas, una misma tienda.': 'Two brands, one store.', 'Integrar dos marcas en un mismo lugar sin que ninguna pierda su voz.': 'Bringing two brands into one place without either losing its voice.',
    'Totto Topara Flagship Store es la tienda insignia de Totto y Topara en Colombia: más de 800 m² donde por primera vez las dos marcas comparten un mismo edificio. Totto habla de la ciudad y el movimiento; Topara, de la montaña y el exterior.': 'Totto Topara Flagship Store is Totto and Topara’s flagship store in Colombia: over 800 m² where, for the first time, the two brands share the same building. Totto speaks of the city and movement; Topara, of the mountain and the outdoors.',
    'La tienda se ordena por pisos: Totto en el primero, Topara en el segundo, Totto Travel en el tercero y, en el cuarto, la cubierta con la terraza de eventos. En el vacío, un muro de escalar.': 'The store is organised by floor: Totto on the first, Topara on the second, Totto Travel on the third and, on the fourth, the roof with the events terrace. In the void, a climbing wall.',
    'El concepto fue desarrollado por Gensler y Nalsani. En regenerativo acompañamos el diseño y la construcción para que la idea llegara completa a la obra, junto a Henry Pineda Arquitectos, encargados de construirla.': 'The concept was developed by Gensler and Nalsani. At regenerativo we supported the design and construction so the idea would arrive complete on site, together with Henry Pineda Arquitectos, who built it.',
    'El vacío': 'The void', 'LA APERTURA': 'THE OPENING', 'El día de la apertura la tienda se volvió escenario: el mismo espacio sirve para vender, mostrar y reunir.': 'On opening day the store became a stage: the same space serves to sell, to show and to gather.',
    'Pasarela': 'Runway', 'El piso se vuelve pasarela.': 'The floor becomes a runway.', 'En la cubierta, la terraza de eventos.': 'On the roof, the events terrace.',
    'Entrada a la tienda bajo la fachada verde de Totto': 'Store entrance under Totto’s green façade',
    // 2026-12-16 · frases y About según la SOMOS 2026
    'Equipo': 'Team', 'Equipo · regenerativo': 'Team · regenerativo', 'El equipo detrás de regenerativo.': 'The team behind regenerativo.',
    'Diseñamos desde la naturaleza, no como referencia sino como principio. Conoce nuestra herramienta y nuestras escalas.': 'We design from nature, not as a reference but as a principle. Discover our tool and our scales.',
    'LA NATURALEZA COMO PRINCIPIO.': 'NATURE AS A PRINCIPLE.',
    'Diseñamos desde la naturaleza, no como referencia sino como principio, entendiendo el todo como un sistema vivo.': 'We design from nature, not as a reference but as a principle, understanding the whole as a living system.',
    '“Así que Dios creó a los seres humanos a su propia imagen.”': '“So God created human beings in his own image.”',
    'Creemos que el trabajo colectivo es la herramienta del éxito.': 'We believe collective work is the tool for success.',
    '“Es mejor ser dos que uno… mejor todavía si son tres, porque una cuerda triple no se corta fácilmente.”': '“Two people are better off than one… three are even better, for a triple-braided cord is not easily broken.”',
    'Remoto o in situ, desde la lectura del lugar hasta la obra.': 'Remote or on site, from reading the place to the built work.',
    'CÓMO PENSAMOS': 'HOW WE THINK', 'La naturaleza como principio': 'Nature as a principle', 'Juntos es más': 'Together is more', 'Antes de trazar, leemos el lugar': 'Before we draw, we read the place',
    'IDENTIDAD Y PROPÓSITO': 'IDENTITY AND PURPOSE', 'Propósito': 'Purpose', 'Visión': 'Vision', 'Misión': 'Mission', 'Valores': 'Values',
    'Existimos para regenerar: devolverle vida a cada lugar, cuidando la naturaleza y a quienes la habitan, junto con otros.': 'We exist to regenerate: to bring life back to each place, caring for nature and for those who live in it, together with others.',
    'Ser en Colombia el estudio creativo referente en diseño regenerativo, que diseña y construye en todas las escalas, junto a quienes habitan cada territorio.': 'To be Colombia’s leading creative studio in regenerative design, designing and building at every scale, together with those who inhabit each territory.',
    'Leemos cada lugar con nuestra Matriz de Biomímesis Regenerativa y, desde ahí, diseñamos y construimos, de la arquitectura al objeto.': 'We read each place with our Regenerative Biomimicry Matrix and, from there, design and build, from architecture to the object.',
    'Respeto profundo por la naturaleza. Cuidado de cada persona: mente, cuerpo y espíritu. Trabajo colectivo. Regenerarnos también a nosotros mismos.': 'Deep respect for nature. Care for each person: mind, body and spirit. Collective work. Regenerating ourselves too.'
  };
  // Textos con partes variables
  var REGLAS = [
    [/^(.+), imagen (\d+) de (\d+)$/, function (m) { return (tr(m[1]) || m[1]) + ', image ' + m[2] + ' of ' + m[3]; }],
    [/^(Encargo|Estudio) (\d{4})$/, function (m) { return EN[m[1]] + ' ' + m[2]; }],
    [/^(Residencial|Comercial|Corporativo|Oficinas) · (\d{4})$/, function (m) { return EN[m[1]] + ' · ' + m[2]; }],
    [/^Enviando… ?$/, function () { return 'Sending…'; }],
    [/^Correo (.+@.+)$/, function (m) { return 'Email ' + m[1]; }],
    [/^(\d+),(\d+) m²$/, function (m) { return m[1] + '.' + m[2] + ' m²'; }]
  ];
  function tr(t) {
    var k = String(t || '').replace(/\s+/g, ' ').trim(); if (!k) return null;
    if (Object.prototype.hasOwnProperty.call(EN, k)) return EN[k];
    for (var i = 0; i < REGLAS.length; i++) { var m = REGLAS[i][0].exec(k); if (m) return REGLAS[i][1](m); }
    return null;
  }
  window.REG_IDIOMA = idioma;
  window.REG_T = function (t) { if (idioma !== 'en') return t; var r = tr(t); return r == null ? t : r; };   // para textos que arma JavaScript (ej. el lema que rota)

  function traducirNodo(raiz) {
    var w = d.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null), n, cambios = [];
    while ((n = w.nextNode())) {
      var p = n.parentElement; if (!p || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(p.tagName) || p.closest('[data-no-traducir]')) continue;
      var v = n.textContent; if (!v.trim()) continue;
      var r = tr(v); if (r != null) cambios.push([n, v.replace(/^(\s*)[\s\S]*?(\s*)$/, function (_, a, b) { return a + r + b; })]);
    }
    cambios.forEach(function (c) { if (c[0].textContent !== c[1]) c[0].textContent = c[1]; });
    var els = raiz.querySelectorAll ? raiz.querySelectorAll('[alt],[aria-label],[placeholder],[title]') : [];
    [].forEach.call(els, function (e) { ['alt', 'aria-label', 'placeholder', 'title'].forEach(function (a) { var v = e.getAttribute(a); if (v) { var r = tr(v); if (r != null && r !== v) e.setAttribute(a, r); } }); });
  }
  function traducirTodo() {
    d.documentElement.lang = 'en';
    var t = tr(d.title); if (t) d.title = t;
    var md = d.querySelector('meta[name="description"]'); if (md) { var r = tr(md.content); if (r) md.content = r; }
    traducirNodo(d.body);
    // Lo que aparece después (mensajes del formulario, galerías)
    new MutationObserver(function (ms) {
      ms.forEach(function (m) {
        if (m.type === 'characterData') { var n = m.target, r = tr(n.textContent); if (r != null && r !== n.textContent.trim()) n.textContent = r; }   // solo escribe si cambia: nunca se repite
        else [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1) traducirNodo(n); else if (n.nodeType === 3) { var r = tr(n.textContent); if (r != null && r !== n.textContent.trim()) n.textContent = r; } });
      });
    }).observe(d.body, { childList: true, subtree: true, characterData: true });
  }

  // Selector ES · EN junto al logo
  function selector() {
    var marca = d.querySelector('header .menu-marca, header .menu-inicio-marca'); if (!marca || d.querySelector('.idioma')) return;
    var s = d.createElement('div'); s.className = 'idioma'; s.setAttribute('data-no-traducir', ''); s.setAttribute('role', 'group'); s.setAttribute('aria-label', idioma === 'en' ? 'Language' : 'Idioma');
    s.innerHTML = '<button type="button" data-i="es" lang="es" aria-pressed="' + (idioma === 'es') + '">ES</button><span aria-hidden="true">·</span><button type="button" data-i="en" lang="en" aria-pressed="' + (idioma === 'en') + '">EN</button>';
    // logo y selector juntos (la fila del menú reparte el espacio entre sus elementos)
    var g = d.createElement('div'); g.className = 'marca-grupo';
    marca.parentNode.insertBefore(g, marca); g.appendChild(marca); g.appendChild(s);
    s.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.dataset.i === idioma) return;
      try { localStorage.setItem(CLAVE, b.dataset.i); } catch (er) {}
      var u = new URL(location.href); u.searchParams.delete('lang'); location.replace(u.pathname + u.search + u.hash);
      if (u.href === location.href) location.reload();
    });
  }
  function iniciar() { if (idioma === 'en') traducirTodo(); selector(); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
