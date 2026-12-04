export interface WordCategory {
    category: string;
    words: string[];
}


export const wordCategories: WordCategory[] = [
    {
        category: "Objetos cotidianos",
        words: [
            "Celular", "Llaves", "Mochila", "Sillón", "Reloj", "Zapatillas", "Botella", "Auriculares", "Cuaderno", "Libro",
            "Laptop", "Tablet", "Televisor", "Control remoto", "Cargador", "Cartera", "Billetera", "Lentes", "Paraguas", "Toalla",
            "Cepillo", "Peine", "Almohada", "Manta", "Lámpara", "Ventilador", "Espejo", "Mesa", "Silla", "Cama",
            "Basurero", "Escoba", "Trapeador", "Caja", "Bolso", "Agenda", "Lápiz", "Lapicero", "Regla", "Calculadora",
            "Termo", "Mochila escolar", "Ropa", "Chaqueta", "Gorra", "Sombrero", "Zapatos", "Sandalias", "Maleta"
        ]
    },
    {
        category: "Lugares",
        words: [
            "Parque", "Supermercado", "Cine", "Oficina", "Playa", "Hospital", "Escuela", "Restaurante",
            "Biblioteca", "Gimnasio", "Banco", "Aeropuerto", "Terminal", "Estadio", "Teatro", "Museo", "Iglesia", "Mercado",
            "Farmacia", "Panadería", "Hotel", "Hostal", "Piscina", "Plaza", "Calle", "Avenida", "Puente", "Montaña",
            "Bosque", "Río", "Lago", "Desierto", "Isla", "Puerto", "Centro comercial", "Universidad", "Laboratorio",
            "Consultorio", "Comisaría", "Estación de policía", "Estación de bomberos", "Zoológico", "Acuario",
            "Parque de diversiones", "Discoteca", "Bar", "Cafetería", "Oficina pública"
        ]
    },
    {
        category: "Profesiones y roles",
        words: [
            "Doctor", "Policía", "Chef", "Bombero", "Maestro", "Astronauta", "Pintor", "Escritor",
            "Ingeniero", "Arquitecto", "Abogado", "Enfermero", "Dentista", "Veterinario", "Mecánico", "Electricista",
            "Carpintero", "Panadero", "Pastelero", "Cajero", "Vendedor", "Gerente", "Administrador", "Contador",
            "Periodista", "Reportero", "Fotógrafo", "Camarógrafo", "Actor", "Actriz", "Cantante", "Músico",
            "Director", "Productor", "Editor", "Diseñador", "Programador", "Desarrollador", "Analista", "Tester",
            "Guardia", "Seguridad", "Conductor", "Chofer", "Piloto", "Capitán", "Marinero", "Soldado"
        ]
    },
    {
        category: "Comida y bebidas",
        words: [
            "Pizza", "Sushi", "Ensalada", "Café", "Helado", "Agua", "Fruta", "Chocolate",
            "Hamburguesa", "Papas fritas", "Hot dog", "Sandwich", "Tacos", "Burritos", "Empanada", "Ceviche",
            "Arroz", "Fideos", "Lasaña", "Sopa", "Caldo", "Pollo frito", "Carne asada", "Pescado",
            "Torta", "Pastel", "Flan", "Gelatina", "Galletas", "Brownies", "Cupcake", "Donas",
            "Yogur", "Leche", "Jugo", "Refresco", "Gaseosa", "Té", "Cerveza", "Vino",
            "Batido", "Smoothie", "Pan", "Pan integral", "Pan dulce", "Croissant", "Queso", "Mantequilla"
        ]
    },
    {
        category: "Animales",
        words: [
            "Perro", "Gato", "León", "Elefante", "Pájaro", "Pez", "Serpiente",
            "Tigre", "Oso", "Lobo", "Zorro", "Mono", "Gorila", "Chimpancé", "Jirafa", "Cebra",
            "Rinoceronte", "Hipopótamo", "Camello", "Caballo", "Burro", "Vaca", "Toro", "Cerdo",
            "Oveja", "Cabra", "Gallina", "Gallo", "Pato", "Águila", "Búho", "Loro",
            "Delfín", "Ballena", "Tiburón", "Pulpo", "Medusa", "Cangrejo", "Langosta", "Tortuga",
            "Cocodrilo", "Lagarto", "Iguana", "Rana", "Sapo", "Mariposa", "Abeja", "Hormiga"
        ]
    },
    {
        category: "Acciones",
        words: [
            "Correr", "Saltar", "Hablar", "Comer", "Dormir", "Leer", "Escribir", "Cantar",
            "Bailar", "Caminar", "Nadar", "Conducir", "Viajar", "Escuchar", "Mirar", "Observar",
            "Pensar", "Buscar", "Encontrar", "Perder", "Comprar", "Vender", "Pagar", "Cobrar",
            "Abrir", "Cerrar", "Entrar", "Salir", "Subir", "Bajar", "Empujar", "Jalar",
            "Construir", "Romper", "Arreglar", "Limpiar", "Cocinar", "Servir", "Cortar", "Mezclar",
            "Lavar", "Secar", "Planchar", "Doblar", "Ordenar", "Desordenar"
        ]
    },
    {
        category: "Sentimientos y emociones",
        words: [
            "Alegría", "Tristeza", "Miedo", "Sorpresa", "Amor", "Enojo",
            "Felicidad", "Nervios", "Vergüenza", "Orgullo", "Celos", "Culpa",
            "Ansiedad", "Calma", "Confianza", "Esperanza", "Frustración", "Aburrimiento",
            "Ternura", "Satisfacción", "Soledad", "Euforia", "Pánico", "Ilusión",
            "Envidia", "Gratitud", "Nostalgia", "Asco", "Timidez", "Paciencia", "Curiosidad", "Decepción",
            "Alivio", "Desesperación", "Compasión", "Admiración", "Melancolía", "Estrés", "Entusiasmo",
            "Inseguridad", "Arrepentimiento", "Rabia"
        ]
    },
    {
        category: "Videojuegos",
        words: [
            "Minecraft", "Fortnite", "GTA", "FIFA", "Call of Duty", "Among Us", "Zelda", "Mario Bros",
            "Pokemon", "League of Legends", "Valorant", "Counter Strike", "Dota", "Roblox", "Clash Royale",
            "Clash of Clans", "Free Fire", "PUBG", "The Sims", "Need for Speed", "God of War",
            "Red Dead Redemption", "Assassins Creed", "Resident Evil", "Silent Hill", "Metal Gear",
            "Mortal Kombat", "Street Fighter", "Tekken", "Final Fantasy", "Skyrim", "Fall Guys",
            "Overwatch", "Apex Legends", "Rocket League", "Plants vs Zombies", "Candy Crush",
            "Angry Birds", "Subway Surfers", "Temple Run", "Cyberpunk", "Elden Ring", "Dark Souls"
        ]
    },
    {
        category: "Películas",
        words: [
            "Titanic", "Avatar", "Matrix", "Jurassic Park", "Harry Potter", "El Padrino", "Toy Story", "Star Wars",
            "Gladiador", "Rocky", "Inception", "Interstellar", "Batman", "Spiderman", "Avengers", "Iron Man",
            "Thor", "Capitán América", "Joker", "Deadpool", "Shrek", "Madagascar", "Kung Fu Panda",
            "Frozen", "Coco", "Up", "Wall E", "Cars", "Buscando a Nemo", "Ratatouille",
            "Piratas del Caribe", "El Hobbit", "El Señor de los Anillos", "Transformers", "Terminator",
            "Alien", "Depredador", "Rambo", "Volver al Futuro", "Indiana Jones", "Matrix Reloaded",
            "El Rey León", "Mi villano favorito", "Los Increíbles", "Intensamente", "Monsters Inc",
            "Oppenheimer", "Rápidos y furiosos", "Mi pobre angelito", "El exorcista", "It", "Forrest Gump",
            "E.T.", "Jumanji", "Encanto", "Moana", "Top Gun", "Misión imposible", "James Bond"
        ]
    },
    {
        category: "Series",
        words: [
            "Breaking Bad", "Game of Thrones", "Stranger Things", "La Casa de Papel", "Friends", "The Simpsons",
            "The Walking Dead", "Naruto", "Dragon Ball", "One Piece", "Attack on Titan", "Death Note",
            "The Office", "How I Met Your Mother", "Modern Family", "The Big Bang Theory",
            "Vikings", "Peaky Blinders", "Dark", "Black Mirror", "Better Call Saul", "Dexter",
            "Lost", "Prison Break", "House", "Grey's Anatomy", "Suits", "Sherlock", "Wednesday",
            "The Boys", "Arcane", "Chernobyl", "Money Heist Korea", "Loki", "WandaVision",
            "Bob Esponja", "El Chavo del 8", "Los Padrinos Mágicos", "Rick and Morty", "El juego del calamar",
            "The Last of Us", "House of the Dragon", "Betty la fea", "Al fondo hay sitio", "Narcos", "Élite",
            "Cobra Kai", "The Mandalorian", "Euphoria", "Bridgerton"
        ]
    },
    {
        category: "Celebridades y actores",
        words: [
            "Leonardo DiCaprio", "Brad Pitt", "Angelina Jolie", "Tom Cruise", "Johnny Depp",
            "Will Smith", "Robert Downey Jr", "Dwayne Johnson", "Scarlett Johansson",
            "Chris Evans", "Chris Hemsworth", "Emma Watson", "Daniel Radcliffe",
            "Jennifer Lawrence", "Keanu Reeves", "Morgan Freeman", "Matt Damon",
            "Natalie Portman", "Gal Gadot", "Ryan Reynolds", "Hugh Jackman",
            "Zendaya", "Timothee Chalamet", "Margot Robbie", "Tom Holland",
            "Beyonce", "Taylor Swift", "Shakira", "Bad Bunny", "Rihanna",
            "Salma Hayek", "Jennifer Aniston", "Jim Carrey", "Adam Sandler", "Eugenio Derbez", "Pedro Pascal",
            "Tom Hanks", "Denzel Washington", "Meryl Streep", "Jackie Chan", "Arnold Schwarzenegger",
            "Sylvester Stallone", "Vin Diesel", "Cillian Murphy", "Penélope Cruz", "Jenna Ortega", "Sandra Bullock"
        ]
    },
    {
        category: "Países",
        words: [
            "Perú", "México", "Argentina", "Brasil", "Chile", "Colombia", "Ecuador", "Bolivia",
            "Estados Unidos", "Canadá", "España", "Francia", "Italia", "Alemania", "Portugal",
            "Inglaterra", "Irlanda", "Escocia", "Japón", "China", "Corea del Sur", "India",
            "Australia", "Nueva Zelanda", "Rusia", "Ucrania", "Egipto", "Marruecos", "Sudáfrica",
            "Nigeria", "Kenya", "Turquía", "Grecia", "Suecia", "Noruega", "Finlandia", "Dinamarca",
            "Holanda", "Bélgica", "Suiza", "Austria", "Polonia", "República Checa", "Hungría"
        ]
    },
    {
        category: "Marcas y empresas",
        words: [
            "Apple", "Google", "Microsoft", "Amazon", "Meta", "Facebook", "Instagram", "WhatsApp",
            "Nike", "Adidas", "Puma", "Reebok", "Coca Cola", "Pepsi", "McDonalds", "Burger King",
            "KFC", "Subway", "Starbucks", "Nestle", "Samsung", "Sony", "LG", "Huawei",
            "Xiaomi", "Intel", "AMD", "Nvidia", "PlayStation", "Xbox", "Nintendo",
            "Netflix", "Disney", "HBO", "Spotify", "Uber", "Airbnb", "Tesla", "Toyota",
            "Honda", "Ford", "Chevrolet", "BMW", "Mercedes", "Audi"
        ]
    },
    {
        category: "Historia",
        words: [
            "Dinosaurios", "Egipto antiguo", "Imperio romano", "Imperio griego", "Edad media",
            "Renacimiento", "Revolución francesa", "Revolución industrial",
            "Primera guerra mundial", "Segunda guerra mundial", "Guerra fría",
            "Descubrimiento de América", "Colonización", "Independencia",
            "Imperio inca", "Civilización maya", "Civilización azteca",
            "Piratas", "Vikingos", "Caballeros", "Castillos", "Faraones",
            "Gladiadores", "Samurais", "Conquistadores", "Exploradores",
            "Reyes", "Reinas", "Emperadores", "Presidentes", "Dictaduras",
            "Democracia", "Monarquía", "Feudalismo", "Esclavitud", "Abolición",
            "Imperios", "Batallas", "Tratados", "Revoluciones"
        ]
    },
    {
        category: "Deportes",
        words: [
            "Básquet", "Vóley", "Tenis", "Natación", "Boxeo", "Ciclismo", "Atletismo", "Golf",
            "Béisbol", "Rugby", "Surf", "Skate", "Karate", "Judo", "Taekwondo", "Esgrima",
            "Gimnasia", "Escalada", "Esquí", "Snowboard", "Patinaje", "Hockey", "Ping pong", "Bádminton",
            "Maratón", "Lucha libre", "Paracaidismo", "Remo", "Canotaje", "Equitación", "Fórmula 1", "Motocross",
            "Handball", "Frontón", "Fútbol americano", "Kickboxing", "Parkour", "Crossfit", "Yoga", "Pesca",
            "Tiro con arco", "Buceo", "Triatlón"
        ]
    },
    {
        category: "Cuerpo humano",
        words: [
            "Cabeza", "Cabello", "Ojo", "Oreja", "Nariz", "Boca", "Diente", "Lengua",
            "Labios", "Cuello", "Hombro", "Brazo", "Codo", "Muñeca", "Mano", "Dedo",
            "Uña", "Pecho", "Espalda", "Ombligo", "Cintura", "Cadera", "Pierna", "Rodilla",
            "Tobillo", "Pie", "Talón", "Corazón", "Pulmón", "Estómago", "Cerebro", "Hígado",
            "Riñón", "Hueso", "Columna", "Ceja", "Pestañas", "Mejilla", "Mentón", "Piel",
            "Sangre", "Músculo"
        ]
    },
    {
        category: "Transporte",
        words: [
            "Auto", "Bus", "Combi", "Mototaxi", "Taxi", "Bicicleta", "Moto", "Tren",
            "Metro", "Avión", "Avioneta", "Helicóptero", "Barco", "Lancha", "Velero", "Submarino",
            "Crucero", "Yate", "Ferry", "Camión", "Ambulancia", "Patrullero", "Camión de bomberos", "Tractor",
            "Grúa", "Scooter", "Teleférico", "Globo aerostático", "Cohete", "Kayak", "Carreta", "Tranvía",
            "Limusina", "Jeep", "Camioneta", "Moto acuática", "Dron", "Monopatín"
        ]
    },
    {
        category: "Música",
        words: [
            "Guitarra", "Piano", "Batería", "Violín", "Bajo", "Saxofón", "Trompeta", "Flauta",
            "Arpa", "Acordeón", "Ukelele", "Cajón", "Charango", "Maracas", "Tambor", "Xilófono",
            "Armónica", "Micrófono", "Parlante", "Karaoke", "Concierto", "Orquesta", "Coro", "DJ",
            "Rock", "Pop", "Reggaetón", "Salsa", "Cumbia", "Bachata", "Merengue", "Rap",
            "Jazz", "Música clásica", "Metal", "Música electrónica", "Huayno", "Ópera", "Serenata", "Vinilo"
        ]
    },
    {
        category: "Cantantes y bandas",
        words: [
            "Karol G", "J Balvin", "Daddy Yankee", "Maluma", "Ozuna", "Peso Pluma", "Feid", "Rauw Alejandro",
            "Rosalía", "Dua Lipa", "Ed Sheeran", "Bruno Mars", "The Weeknd", "Billie Eilish", "Ariana Grande",
            "Justin Bieber", "Lady Gaga", "Michael Jackson", "Madonna", "Elvis Presley", "Queen", "The Beatles",
            "Coldplay", "Maroon 5", "Imagine Dragons", "Metallica", "AC/DC", "Nirvana", "Guns N' Roses",
            "BTS", "Blackpink", "Soda Stereo", "Maná", "Juanes", "Luis Miguel", "Marc Anthony", "Romeo Santos",
            "Gian Marco", "Eva Ayllón", "Grupo 5", "Agua Marina", "Christian Nodal", "Selena",
            "Enrique Iglesias", "Ricky Martin"
        ]
    },
    {
        category: "Personajes",
        words: [
            "Mickey Mouse", "Pato Donald", "Goku", "Pikachu", "Mario", "Sonic", "Superman", "Wonder Woman",
            "Hulk", "Wolverine", "Homero Simpson", "Scooby Doo", "Garfield", "Snoopy", "Bugs Bunny", "Pantera Rosa",
            "Pinocho", "Cenicienta", "Blancanieves", "Caperucita Roja", "Peter Pan", "Campanita", "Aladino", "Simba",
            "Elsa", "Woody", "Buzz Lightyear", "Rayo McQueen", "Minions", "Darth Vader", "Yoda", "Gandalf",
            "Jack Sparrow", "Drácula", "Frankenstein", "Papá Noel", "Chapulín Colorado", "Condorito", "Mafalda",
            "Doraemon", "Hello Kitty", "Barbie", "Tarzán", "Winnie Pooh", "Pac-Man"
        ]
    },
    {
        category: "Comida latina",
        words: [
            "Lomo saltado", "Ají de gallina", "Causa", "Anticuchos", "Pollo a la brasa", "Arroz chaufa",
            "Papa a la huancaína", "Rocoto relleno", "Tamales", "Juane", "Chicharrón", "Pachamanca", "Cuy",
            "Arroz con pollo", "Tacu tacu", "Picarones", "Suspiro limeño", "Mazamorra morada", "Chicha morada",
            "Inca Kola", "Pisco sour", "Leche de tigre", "Choclo", "Tequeños", "Salchipapa", "Butifarra",
            "Arepa", "Quesadilla", "Enchiladas", "Guacamole", "Nachos", "Asado", "Choripán", "Feijoada",
            "Paella", "Churros", "Alfajor", "Dulce de leche", "Mate", "Pupusas", "Mole", "Pozole", "Bandeja paisa"
        ]
    },
    {
        category: "Naturaleza y clima",
        words: [
            "Lluvia", "Nieve", "Granizo", "Trueno", "Relámpago", "Arcoíris", "Tornado", "Huracán",
            "Terremoto", "Volcán", "Niebla", "Viento", "Sol", "Luna", "Estrella", "Nube",
            "Cascada", "Cueva", "Glaciar", "Selva", "Cerro", "Valle", "Arena", "Ola",
            "Árbol", "Flor", "Rosa", "Girasol", "Cactus", "Hongo", "Roca", "Fuego",
            "Hielo", "Tormenta", "Atardecer", "Amanecer", "Eclipse", "Cometa", "Aurora boreal", "Planeta",
            "Oasis", "Palmera"
        ]
    },
    {
        category: "Juegos y juguetes",
        words: [
            "Ajedrez", "Damas", "Dominó", "Ludo", "Monopoly", "Uno", "Jenga", "Twister",
            "Bingo", "Lotería", "Rompecabezas", "Cubo Rubik", "Lego", "Yoyo", "Trompo", "Canicas",
            "Peluche", "Pelota", "Escondidas", "Chapadas", "Matagente", "Rayuela", "Columpio", "Tobogán",
            "Sube y baja", "Carro a control remoto", "Pistola de agua", "Burbujas", "Plastilina", "Naipes",
            "Póker", "Dados", "Batalla naval", "Teléfono malogrado", "Mímica", "Verdad o reto",
            "Piedra, papel o tijera", "Sudoku", "Crucigrama", "Sopa de letras", "Futbolín", "Billar",
            "Dardos", "Bolos", "Hula hula"
        ]
    },
    {
        category: "Fiestas y celebraciones",
        words: [
            "Navidad", "Año Nuevo", "Halloween", "Cumpleaños", "Boda", "Bautizo", "Graduación", "San Valentín",
            "Día de la Madre", "Día del Padre", "Fiestas Patrias", "Carnaval", "Semana Santa", "Quinceañero",
            "Baby shower", "Despedida de soltero", "Aniversario", "Inti Raymi", "Día de Muertos", "Reyes Magos",
            "Oktoberfest", "Año Nuevo chino", "Día del Niño", "Fiesta de promoción", "Pijamada", "Parrillada",
            "Piñata", "Globos", "Confeti", "Fuegos artificiales", "Brindis", "Regalo", "Disfraz",
            "Árbol de Navidad", "Pavo", "Panetón", "Villancicos", "Velas", "Serpentina"
        ]
    },
    {
        category: "Ciudades",
        words: [
            "Lima", "Cusco", "Arequipa", "Trujillo", "Piura", "Iquitos", "Puno", "Buenos Aires",
            "Santiago", "Bogotá", "Medellín", "Quito", "La Paz", "Ciudad de México", "Cancún", "Caracas",
            "Montevideo", "Río de Janeiro", "São Paulo", "Nueva York", "Los Ángeles", "Miami", "Las Vegas", "Madrid",
            "Barcelona", "París", "Londres", "Roma", "Venecia", "Berlín", "Ámsterdam", "Tokio",
            "Pekín", "Seúl", "Dubái", "Moscú", "Estambul", "El Cairo", "Sídney", "Toronto",
            "Hong Kong", "Jerusalén"
        ]
    },
    {
        category: "Fútbol",
        words: [
            "Messi", "Cristiano Ronaldo", "Neymar", "Mbappé", "Haaland", "Vinícius", "Lamine Yamal", "Maradona",
            "Pelé", "Ronaldinho", "Zidane", "Paolo Guerrero", "Jefferson Farfán", "Claudio Pizarro", "Teófilo Cubillas",
            "Luis Suárez", "James Rodríguez", "Real Madrid", "Manchester United", "Liverpool", "Bayern Múnich",
            "Juventus", "PSG", "Boca Juniors", "River Plate", "Alianza Lima", "Universitario", "Sporting Cristal",
            "Mundial", "Copa América", "Champions League", "Penal", "Tiro libre", "Córner", "Offside",
            "Tarjeta roja", "Arquero", "Hincha", "Árbitro", "Gol", "VAR", "Chilena", "Balón de Oro", "Clásico"
        ]
    }
];

export function getCategoryNames(): string[] {
    return wordCategories.map(c => c.category);
}
