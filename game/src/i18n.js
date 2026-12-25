// Text.
//
// Both languages live in one table, side by side, so a key can never exist in
// English and be missing in Portuguese — the shape of the data makes that
// impossible rather than relying on a check. English is index 0, Brazilian
// Portuguese index 1.

export const LANGUAGES = [
  { id: 'en', label: 'ENGLISH', native: 'ENGLISH' },
  { id: 'pt-BR', label: 'PORTUGUESE (BRAZIL)', native: 'PORTUGUÊS (BRASIL)' },
];

const T = {
  // -- shell ---------------------------------------------------------------
  'game.title': ['ASPHALT INHERITANCE', 'HERANÇA DE ASFALTO'],
  'game.subtitle': ['STREET RACING CAREER · VALE HARBOR', 'CARREIRA DE RUA · VALE HARBOR'],

  'common.back': ['BACK', 'VOLTAR'],
  'common.confirm': ['CONFIRM', 'CONFIRMAR'],
  'common.cancel': ['CANCEL', 'CANCELAR'],
  'common.continue': ['CONTINUE', 'CONTINUAR'],
  'common.yes': ['YES', 'SIM'],
  'common.no': ['NO', 'NÃO'],
  'common.on': ['ON', 'LIG'],
  'common.off': ['OFF', 'DESL'],
  'common.none': ['NONE', 'NENHUM'],
  'common.locked': ['LOCKED', 'BLOQUEADO'],
  'common.owned': ['OWNED', 'ADQUIRIDO'],
  'common.buy': ['BUY', 'COMPRAR'],
  'common.sell': ['SELL', 'VENDER'],
  'common.equipped': ['FITTED', 'INSTALADO'],
  'common.install': ['FIT', 'INSTALAR'],
  'common.price': ['PRICE', 'PREÇO'],
  'common.total': ['TOTAL', 'TOTAL'],
  'common.loading': ['LOADING', 'CARREGANDO'],
  'common.saved': ['Progress saved.', 'Progresso salvo.'],
  'common.select': ['SELECT', 'SELECIONAR'],
  'common.navigate': ['MOVE', 'MOVER'],
  'common.tabs': ['TABS', 'ABAS'],
  'common.max': ['MAX', 'MÁX'],
  'common.best': ['BEST', 'MELHOR'],
  'common.new': ['NEW', 'NOVO'],
  'common.restoreDefaults': ['RESTORE DEFAULTS', 'RESTAURAR PADRÕES'],
  'common.next': ['NEXT', 'PRÓXIMO'],
  'common.remove': ['REMOVE', 'REMOVER'],
  'common.all': ['ALL', 'TUDO'],
  'common.day': ['DAY', 'DIA'],
  'common.enter': ['ENTER', 'ENTRAR'],
  'common.delete': ['DELETE', 'APAGAR'],
  'common.slot': ['SLOT', 'ESPAÇO'],
  'common.free': ['FREE', 'GRÁTIS'],
  'common.name': ['NAME', 'NOME'],
  'common.category': ['CATEGORY', 'CATEGORIA'],
  'common.difficulty': ['DIFFICULTY', 'DIFICULDADE'],
  'common.filter': ['FILTER', 'FILTRAR'],
  'common.laps': ['LAPS', 'VOLTAS'],
  'common.unavailable': ['UNAVAILABLE', 'INDISPONÍVEL'],
  'common.close': ['CLOSE', 'FECHAR'],

  // -- menu ----------------------------------------------------------------
  'menu.newGame': ['NEW CAREER', 'NOVA CARREIRA'],
  'menu.continue': ['CONTINUE', 'CONTINUAR'],
  'menu.loadGame': ['LOAD CAREER', 'CARREGAR'],
  'menu.settings': ['SETTINGS', 'AJUSTES'],
  'menu.extras': ['EXTRAS', 'EXTRAS'],
  'menu.exit': ['EXIT', 'SAIR'],
  'menu.garage': ['GARAGE', 'GARAGEM'],
  'menu.needSave': ['No saved career yet.', 'Nenhuma carreira salva ainda.'],
  'menu.exitConfirm': ['Leave Vale Harbor?', 'Sair de Vale Harbor?'],
  'menu.exitHint': ['A browser tab cannot close itself — close it when you are ready.',
    'Uma aba do navegador não se fecha sozinha — feche quando quiser.'],
  'menu.blurb.new': ['Inherit a car and a city, and start from almost nothing.',
    'Herde um carro e uma cidade, e comece quase do zero.'],
  'menu.blurb.continue': ['Pick up your most recent career.', 'Retome sua carreira mais recente.'],
  'menu.blurb.load': ['Choose a career from your save slots.', 'Escolha uma carreira salva.'],
  'menu.blurb.settings': ['Audio, video, controls, language and driving aids.',
    'Áudio, vídeo, controles, idioma e assistências.'],
  'menu.blurb.extras': ['Records, achievements, statistics and the gallery.',
    'Recordes, conquistas, estatísticas e galeria.'],
  'menu.blurb.exit': ['Close the game.', 'Fechar o jogo.'],

  // -- boot ----------------------------------------------------------------
  'boot.fonts': ['BAKING THE TYPEFACE', 'GERANDO A TIPOGRAFIA'],
  'boot.icons': ['DRAWING THE INTERFACE', 'DESENHANDO A INTERFACE'],
  'boot.city': ['BUILDING VALE HARBOR', 'CONSTRUINDO VALE HARBOR'],
  'boot.cars': ['PAINTING THE CARS', 'PINTANDO OS CARROS'],
  'boot.story': ['DEVELOPING THE PHOTOGRAPHS', 'REVELANDO AS FOTOGRAFIAS'],
  'boot.audio': ['TUNING THE ENGINES', 'AFINANDO OS MOTORES'],
  'boot.ready': ['OPENING THE LOCK-UP', 'ABRINDO O GALPÃO'],

  // -- saving --------------------------------------------------------------
  'save.day': ['DAY {day}', 'DIA {day}'],
  'save.cars': ['{n} CARS', '{n} CARROS'],
  'save.medals': ['{n} MEDALS', '{n} MEDALHAS'],
  'save.slotEmpty': ['EMPTY SLOT', 'ESPAÇO VAZIO'],
  'save.corrupt': ['DAMAGED SAVE', 'SALVAMENTO DANIFICADO'],
  'save.corruptHint': ['This slot could not be read. Starting here will replace it.',
    'Não foi possível ler este espaço. Começar aqui vai substituí-lo.'],
  'save.autoSlot': ['AUTOSAVE', 'AUTOMÁTICO'],
  'save.deleteConfirm': ['Delete this career permanently?', 'Apagar esta carreira para sempre?'],
  'save.overwrite': ['IN USE', 'EM USO'],
  'save.noSaves': ['No careers saved yet.', 'Nenhuma carreira salva ainda.'],
  'save.errorFull': ['Storage is full. Delete a save and try again.',
    'Armazenamento cheio. Apague um salvamento e tente de novo.'],
  'save.errorUnavailable': ['This browser will not let the game save.',
    'Este navegador não permite que o jogo salve.'],

  // -- new career ----------------------------------------------------------
  'newgame.title': ['NEW CAREER', 'NOVA CARREIRA'],
  'newgame.namePrompt': ['WHAT DO THEY CALL YOU?', 'COMO TE CHAMAM?'],
  'newgame.nameHint': ['Type a name, then press Enter.', 'Digite um nome e pressione Enter.'],
  'newgame.chooseSlot': ['CHOOSE A SLOT', 'ESCOLHA UM ESPAÇO'],
  'newgame.chooseDifficulty': ['CHOOSE A DIFFICULTY', 'ESCOLHA A DIFICULDADE'],
  'newgame.begin': ['BEGIN', 'COMEÇAR'],
  'newgame.defaultName': ['HEIR', 'HERDEIRO'],

  // -- difficulty ----------------------------------------------------------
  'difficulty.easy': ['EASY', 'FÁCIL'],
  'difficulty.medium': ['MEDIUM', 'MÉDIO'],
  'difficulty.hard': ['HARD', 'DIFÍCIL'],
  'difficulty.easyBlurb': ['Rivals on softer setups, lighter traffic, gentler wear. Good for learning the city.',
    'Rivais com acertos mais leves, menos trânsito e desgaste suave. Bom para conhecer a cidade.'],
  'difficulty.mediumBlurb': ['Rivals run competitive builds and hold their lines. The intended experience.',
    'Rivais com carros competitivos que seguram a linha. A experiência pretendida.'],
  'difficulty.hardBlurb': ['Rivals arrive on optimal setups, defend hard and rarely err. Dense traffic, strict medals.',
    'Rivais com acerto ótimo, defendem forte e quase não erram. Trânsito denso, medalhas duras.'],
  'difficulty.rivalSkill': ['RIVAL SKILL', 'HABILIDADE'],
  'difficulty.rivalKit': ['RIVAL CARS', 'CARROS RIVAIS'],
  'difficulty.wear': ['WEAR RATE', 'DESGASTE'],
  'difficulty.traffic': ['TRAFFIC', 'TRÂNSITO'],
  'difficulty.medals': ['MEDAL TARGETS', 'METAS'],
  'difficulty.changeLater': ['You can change this later in the settings.',
    'Você pode mudar isso depois nos ajustes.'],

  // -- settings ------------------------------------------------------------
  'settings.title': ['SETTINGS', 'AJUSTES'],
  'settings.audio': ['AUDIO', 'ÁUDIO'],
  'settings.video': ['VIDEO', 'VÍDEO'],
  'settings.gameplay': ['GAMEPLAY', 'JOGO'],
  'settings.controls': ['CONTROLS', 'CONTROLES'],
  'settings.language': ['LANGUAGE', 'IDIOMA'],
  'settings.master': ['MASTER VOLUME', 'VOLUME GERAL'],
  'settings.music': ['MUSIC', 'MÚSICA'],
  'settings.sfx': ['EFFECTS', 'EFEITOS'],
  'settings.engine': ['ENGINES', 'MOTORES'],
  'settings.ambience': ['AMBIENCE', 'AMBIENTE'],
  'settings.mute': ['MUTE EVERYTHING', 'SILENCIAR TUDO'],
  'settings.effects': ['EFFECT QUALITY', 'QUALIDADE DOS EFEITOS'],
  'settings.effectsOff': ['OFF', 'DESLIGADO'],
  'settings.effectsLight': ['LIGHT', 'LEVE'],
  'settings.effectsFull': ['FULL', 'COMPLETO'],
  'settings.effectsHint': ['Lower settings draw fewer particles and skip the lighting pass.',
    'Ajustes menores desenham menos partículas e pulam a camada de luz.'],
  'settings.screenShake': ['SCREEN SHAKE', 'TREMOR DE TELA'],
  'settings.scanlines': ['SCANLINES', 'LINHAS DE VARREDURA'],
  'settings.vignette': ['VIGNETTE', 'VINHETA'],
  'settings.speedLines': ['SPEED LINES', 'LINHAS DE VELOCIDADE'],
  'settings.minimap': ['MINIMAP', 'MINIMAPA'],
  'settings.showFps': ['SHOW FRAME RATE', 'MOSTRAR TAXA DE QUADROS'],
  'settings.fullscreen': ['FULLSCREEN', 'TELA CHEIA'],
  'settings.fullscreenFailed': ['This browser refused fullscreen.', 'Este navegador recusou a tela cheia.'],
  'settings.reducedMotion': ['REDUCED MOTION', 'MOVIMENTO REDUZIDO'],
  'settings.reducedMotionHint': ['Steadies the camera and softens screen effects.',
    'Estabiliza a câmera e suaviza os efeitos de tela.'],
  'settings.transmission': ['TRANSMISSION', 'TRANSMISSÃO'],
  'settings.transmissionAuto': ['AUTOMATIC', 'AUTOMÁTICA'],
  'settings.transmissionManual': ['MANUAL', 'MANUAL'],
  'settings.transmissionHint': ['Automatic shifts for you using each car’s own gear speeds.',
    'A automática troca por você usando as marchas de cada carro.'],
  'settings.assist': ['TRACTION AID', 'CONTROLE DE TRAÇÃO'],
  'settings.assistHint': ['Trims the throttle when the rear steps out. Costs a little pace.',
    'Corta o acelerador quando a traseira sai. Custa um pouco de ritmo.'],
  'settings.racingLine': ['RACING LINE', 'LINHA DE CORRIDA'],
  'settings.units': ['UNITS', 'UNIDADES'],
  'settings.unitsMetric': ['METRIC (KM/H)', 'MÉTRICO (KM/H)'],
  'settings.unitsImperial': ['IMPERIAL (MPH)', 'IMPERIAL (MPH)'],
  'settings.hints': ['TUTORIAL HINTS', 'DICAS'],
  'settings.gamepad': ['GAMEPAD', 'CONTROLE'],
  'settings.gamepadFound': ['Gamepad connected: {name}', 'Controle conectado: {name}'],
  'settings.gamepadNone': ['No gamepad detected. Press a button on one to wake it.',
    'Nenhum controle detectado. Pressione um botão para acordá-lo.'],
  'settings.pressKey': ['PRESS A KEY', 'PRESSIONE UMA TECLA'],
  'settings.clearBinding': ['ESC cancels · C clears', 'ESC cancela · C limpa'],
  'settings.resetBindings': ['Restore the default controls?', 'Restaurar os controles padrão?'],
  'settings.altKey': ['alternate', 'alternativa'],

  // -- controls ------------------------------------------------------------
  'act.accelerate': ['Accelerate', 'Acelerar'],
  'act.brake': ['Brake / Reverse', 'Frear / Ré'],
  'act.steerLeft': ['Steer left', 'Virar à esquerda'],
  'act.steerRight': ['Steer right', 'Virar à direita'],
  'act.handbrake': ['Handbrake', 'Freio de mão'],
  'act.nitro': ['Nitrous', 'Nitro'],
  'act.shiftUp': ['Shift up', 'Marcha acima'],
  'act.shiftDown': ['Shift down', 'Marcha abaixo'],
  'act.lookBack': ['Look back', 'Olhar para trás'],
  'act.horn': ['Horn', 'Buzina'],
  'act.resetCar': ['Recover car', 'Recuperar carro'],
  'act.cameraCycle': ['Change camera', 'Trocar câmera'],
  'act.uiUp': ['Menu up', 'Menu acima'],
  'act.uiDown': ['Menu down', 'Menu abaixo'],
  'act.uiLeft': ['Menu left', 'Menu esquerda'],
  'act.uiRight': ['Menu right', 'Menu direita'],
  'act.confirm': ['Confirm', 'Confirmar'],
  'act.cancel': ['Back', 'Voltar'],
  'act.tabPrev': ['Previous tab', 'Aba anterior'],
  'act.tabNext': ['Next tab', 'Próxima aba'],
  'act.pause': ['Pause', 'Pausar'],
  'act.map': ['Map', 'Mapa'],
  'act.garage': ['Garage', 'Garagem'],
  'act.photo': ['Photo mode', 'Modo foto'],
  'act.restart': ['Restart race', 'Reiniciar corrida'],
  'group.driving': ['DRIVING', 'DIREÇÃO'],
  'group.camera': ['CAMERA & EXTRAS', 'CÂMERA E EXTRAS'],
  'group.interface': ['INTERFACE', 'INTERFACE'],

  // -- hud -----------------------------------------------------------------
  'hud.lap': ['LAP', 'VOLTA'],
  'hud.pos': ['POS', 'POS'],
  'hud.best': ['BEST', 'MELHOR'],
  'hud.last': ['LAST', 'ÚLTIMA'],
  'hud.gap': ['GAP', 'DIF'],
  'hud.nitro': ['NITRO', 'NITRO'],
  'hud.brakes': ['BRAKES', 'FREIOS'],
  'hud.fuel': ['FUEL', 'COMB'],
  'hud.tyres': ['TYRES', 'PNEUS'],
  'hud.damage': ['DAMAGE', 'DANOS'],
  'hud.wrongWay': ['WRONG WAY', 'VIA ERRADA'],
  'hud.finalLap': ['FINAL LAP', 'ÚLTIMA VOLTA'],
  'hud.go': ['GO', 'VAI'],
  'hud.pitIn': ['PIT THIS LAP', 'BOX NESTA VOLTA'],
  'hud.pitting': ['IN THE PITS', 'NO BOX'],
  'hud.sector': ['SECTOR', 'SETOR'],
  'hud.fastestLap': ['FASTEST LAP', 'VOLTA MAIS RÁPIDA'],
  'hud.newRecord': ['NEW RECORD', 'NOVO RECORDE'],
  'hud.speedUnit': ['KM/H', 'KM/H'],
  'hud.gear': ['GEAR', 'MARCHA'],
  'hud.reverse': ['R', 'R'],

  // -- brake bands ---------------------------------------------------------
  'brake.normal': ['NORMAL', 'NORMAL'],
  'brake.slight': ['SLIGHTLY REDUCED', 'LEVEMENTE REDUZIDO'],
  'brake.reduced': ['NOTICEABLY REDUCED', 'MUITO REDUZIDO'],
  'brake.severe': ['SIGNIFICANTLY REDUCED', 'GRAVEMENTE REDUZIDO'],
  'brake.failing': ['EXTREMELY WEAK', 'EXTREMAMENTE FRACO'],
  'brake.warnWorn': ['Brakes are fading.', 'Os freios estão perdendo força.'],
  'brake.warnGone': ['Brakes have almost nothing left.', 'Os freios não têm quase nada.'],

  // -- race formats --------------------------------------------------------
  'race.circuit': ['CIRCUIT', 'CIRCUITO'],
  'race.sprint': ['SPRINT', 'SPRINT'],
  'race.timeTrial': ['TIME TRIAL', 'CONTRA O TEMPO'],
  'race.duel': ['DUEL', 'DUELO'],
  'race.grid': ['GRID RACE', 'LARGADA EM GRID'],
  'race.speedRun': ['SPEED RUN', 'VELOCIDADE'],
  'race.endurance': ['ENDURANCE', 'ENDURANCE'],
  'race.special': ['SPECIAL', 'ESPECIAL'],
  'race.drift': ['DRIFT', 'DRIFT'],

  // -- medals --------------------------------------------------------------
  'medal.none': ['NO MEDAL', 'SEM MEDALHA'],
  'medal.bronze': ['BRONZE', 'BRONZE'],
  'medal.silver': ['SILVER', 'PRATA'],
  'medal.gold': ['GOLD', 'OURO'],
  'medal.platinum': ['PLATINUM', 'PLATINA'],
  'medal.needPos': ['Finish P{n} or better', 'Termine em P{n} ou melhor'],
  'medal.needTime': ['Finish under {time}', 'Termine abaixo de {time}'],
  'medal.needSpeed': ['Reach {v} km/h', 'Atinja {v} km/h'],
  'medal.needDrift': ['Drift {v} m', 'Derrape {v} m'],

  // -- pause ---------------------------------------------------------------
  'pause.title': ['PAUSED', 'PAUSADO'],
  'pause.resume': ['RESUME', 'RETOMAR'],
  'pause.restart': ['RESTART', 'REINICIAR'],
  'pause.settings': ['SETTINGS', 'AJUSTES'],
  'pause.quit': ['QUIT TO MAP', 'SAIR PARA O MAPA'],
  'pause.quitConfirm': ['Quit the race? Wear and damage stay with the car.',
    'Sair da corrida? O desgaste e os danos ficam no carro.'],
  'pause.photo': ['PHOTO MODE', 'MODO FOTO'],

  // -- map / hub -----------------------------------------------------------
  'map.events': ['EVENTS', 'EVENTOS'],
  'map.freeRoam': ['FREE ROAM', 'EXPLORAR'],
  'map.noEvents': ['Nothing running here right now.', 'Nada acontecendo aqui agora.'],
  'map.nextStory': ['NEXT IN THE STORY', 'PRÓXIMO NA HISTÓRIA'],
  'map.completed': ['DONE', 'CONCLUÍDO'],

  // -- entry requirements --------------------------------------------------
  'entry.noCar': ['You have no car that can start.', 'Você não tem carro que possa largar.'],
  'entry.minIndex': ['Needs index {value} or more — this car has {have}.',
    'Exige índice {value} ou mais — este carro tem {have}.'],
  'entry.maxIndex': ['Index must not exceed {value} — this car has {have}.',
    'O índice não pode passar de {value} — este carro tem {have}.'],
  'entry.classes': ['Restricted to: {value}.', 'Restrito a: {value}.'],
  'entry.drivetrain': ['{value} only.', 'Somente {value}.'],
  'entry.condition': ['The car must be at least {value}% healthy.',
    'O carro precisa estar com pelo menos {value}% de integridade.'],
  'entry.fuel': ['The tank is empty.', 'O tanque está vazio.'],
  'entry.fee': ['The entry fee is {value}.', 'A inscrição custa {value}.'],
  'entry.ready': ['READY TO RACE', 'PRONTO PARA CORRER'],

  // -- shop / workshop -----------------------------------------------------
  'shop.dealer': ['DEALER', 'CONCESSIONÁRIA'],
  'shop.property': ['PROPERTY', 'IMÓVEIS'],
  'shop.cannotAfford': ['You need {value}.', 'Você precisa de {value}.'],
  'shop.categoryLocked': ['Unlocks at category {value}.', 'Desbloqueia na categoria {value}.'],
  'shop.noSpace': ['No garage space. Buy a bigger garage first.',
    'Sem espaço na garagem. Compre uma garagem maior.'],
  'shop.bought': ['{name} is in the garage.', '{name} está na garagem.'],
  'shop.sold': ['Sold {name} for {value}.', 'Vendeu {name} por {value}.'],
  'shop.lastCar': ['You cannot sell your only car.', 'Você não pode vender seu único carro.'],
  'shop.heirloom': ['This one is not for sale. It was his.', 'Este não está à venda. Era dele.'],
  'shop.confirmSell': ['Sell {name} for {value}?', 'Vender {name} por {value}?'],
  'shop.garageBought': ['{name} is yours.', '{name} é sua.'],
  'shop.maxLevel': ['Already at the highest tier.', 'Já está no nível máximo.'],
  'shop.installed': ['Fitted: {name}.', 'Instalado: {name}.'],
  'shop.removed': ['Part removed, {value} recovered.', 'Peça removida, {value} recuperados.'],
  'shop.nothingFitted': ['Nothing fitted there.', 'Nada instalado aí.'],
  'shop.locked': ['Not unlocked yet.', 'Ainda não desbloqueado.'],
  'shop.applied': ['Applied.', 'Aplicado.'],
  'shop.nothingToDo': ['Nothing to do there.', 'Nada a fazer aí.'],
  'shop.tankFull': ['The tank is already full.', 'O tanque já está cheio.'],
  'shop.refuelled': ['Tank filled.', 'Tanque abastecido.'],
  'shop.tyresFitted': ['Fitted {name} tyres.', 'Pneus {name} instalados.'],
  'shop.brakesServiced': ['Brakes rebuilt.', 'Freios refeitos.'],
  'shop.serviced': ['Mechanical service done.', 'Revisão mecânica concluída.'],
  'shop.bodyRepaired': ['Bodywork straightened.', 'Lataria endireitada.'],
  'shop.restored': ['Paint restored.', 'Pintura restaurada.'],
  'shop.fullService': ['Everything sorted.', 'Tudo resolvido.'],
  'shop.capacity': ['SPACE {used}/{total}', 'ESPAÇO {used}/{total}'],
  'shop.tradeIn': ['TRADE-IN', 'VALOR DE TROCA'],
  'shop.partNotFitted': ['That part does not fit this car.', 'Essa peça não serve neste carro.'],

  // -- work orders ---------------------------------------------------------
  'work.refuel': ['REFUEL', 'ABASTECER'],
  'work.tyres': ['FIT TYRES', 'TROCAR PNEUS'],
  'work.brakes': ['REBUILD BRAKES', 'REFAZER FREIOS'],
  'work.service': ['MECHANICAL SERVICE', 'REVISÃO MECÂNICA'],
  'work.body': ['BODY REPAIR', 'REPARO DE LATARIA'],
  'work.restore': ['PAINT RESTORATION', 'RESTAURO DA PINTURA'],
  'work.full': ['FULL SERVICE', 'REVISÃO COMPLETA'],

  // -- garage --------------------------------------------------------------
  'garage.garage': ['CARS', 'CARROS'],
  'garage.workshop': ['WORKSHOP', 'OFICINA'],
  'garage.upgrades': ['UPGRADES', 'MELHORIAS'],
  'garage.appearance': ['APPEARANCE', 'APARÊNCIA'],
  'garage.history': ['HISTORY', 'HISTÓRICO'],
  'garage.noCars': ['The garage is empty.', 'A garagem está vazia.'],
  'garage.index': ['PERFORMANCE INDEX', 'ÍNDICE DE DESEMPENHO'],
  'garage.topSpeed': ['TOP SPEED', 'VEL. MÁXIMA'],
  'garage.accel': ['0-100 KM/H', '0-100 KM/H'],
  'garage.mass': ['MASS', 'MASSA'],
  'garage.power': ['POWER', 'POTÊNCIA'],
  'garage.drivetrain': ['DRIVETRAIN', 'TRAÇÃO'],
  'garage.odometer': ['ODOMETER', 'ODÔMETRO'],
  'garage.gears': ['GEARS', 'MARCHAS'],
  'garage.setActive': ['DRIVE THIS', 'DIRIGIR ESTE'],
  'garage.active': ['CURRENT CAR', 'CARRO ATUAL'],
  'garage.condition': ['CONDITION', 'CONDIÇÃO'],
  'garage.engine': ['ENGINE', 'MOTOR'],
  'garage.gearbox': ['GEARBOX', 'CÂMBIO'],
  'garage.suspension': ['SUSPENSION', 'SUSPENSÃO'],
  'garage.body': ['BODY', 'LATARIA'],
  'garage.tyres': ['TYRES', 'PNEUS'],
  'garage.fuel': ['FUEL', 'COMBUSTÍVEL'],
  'garage.tradeoff': ['TRADE-OFF', 'CONTRAPARTIDA'],
  'garage.paint': ['PRIMARY PAINT', 'PINTURA PRINCIPAL'],
  'garage.paintSecondary': ['SECONDARY PAINT', 'PINTURA SECUNDÁRIA'],
  'garage.wheel': ['WHEELS', 'RODAS'],
  'garage.spoiler': ['SPOILER', 'AEROFÓLIO'],
  'garage.bumper': ['BUMPERS', 'PARA-CHOQUES'],
  'garage.exhaust': ['EXHAUST', 'ESCAPAMENTO'],
  'garage.decal': ['DECALS', 'ADESIVOS'],
  'garage.lights': ['LIGHT KIT', 'KIT DE LUZES'],
  'garage.tint': ['WINDOW TINT', 'INSULFILME'],
  'garage.compound': ['COMPOUND', 'COMPOSTO'],

  // -- vehicle history -----------------------------------------------------
  'history.acquired': ['Came into your hands.', 'Chegou às suas mãos.'],
  'history.upgrade': ['Fitted {name}.', 'Instalou {name}.'],
  'history.service': ['Serviced.', 'Revisado.'],
  'history.tyres': ['Fitted {name} tyres.', 'Instalou pneus {name}.'],
  'history.brakes': ['Brakes rebuilt.', 'Freios refeitos.'],
  'history.body': ['Bodywork straightened.', 'Lataria endireitada.'],
  'history.restore': ['Paint restored.', 'Pintura restaurada.'],
  'history.cosmetic': ['Changed its look.', 'Mudou o visual.'],
  'history.race': ['{name} — finished P{position}.', '{name} — terminou em P{position}.'],
  'history.record': ['Set a track record at {name}.', 'Marcou recorde em {name}.'],
  'history.title': ['VEHICLE HISTORY', 'HISTÓRICO DO VEÍCULO'],
  'history.empty': ['Nothing recorded yet.', 'Nada registrado ainda.'],

  // -- brief ---------------------------------------------------------------
  'brief.title': ['EVENT BRIEF', 'RESUMO DO EVENTO'],
  'brief.format': ['FORMAT', 'FORMATO'],
  'brief.track': ['LAYOUT', 'TRAÇADO'],
  'brief.field': ['FIELD', 'GRID'],
  'brief.entryFee': ['ENTRY', 'INSCRIÇÃO'],
  'brief.win': ['WIN', 'VITÓRIA'],
  'brief.podium': ['PODIUM', 'PÓDIO'],
  'brief.finish': ['FINISH', 'CHEGADA'],
  'brief.medalTargets': ['MEDAL TARGETS', 'METAS DE MEDALHA'],
  'brief.conditions': ['CONDITIONS', 'CONDIÇÕES'],
  'brief.tyreAdvice': ['TYRE ADVICE', 'DICA DE PNEUS'],
  'brief.chooseCar': ['CAR', 'CARRO'],
  'brief.start': ['START', 'LARGAR'],
  'brief.corners': ['CORNERS', 'CURVAS'],
  'brief.length': ['LENGTH', 'EXTENSÃO'],
  'brief.yourBest': ['YOUR BEST', 'SEU MELHOR'],
  'brief.rivals': ['KNOWN ENTRANTS', 'PARTICIPANTES'],
  'brief.pits': ['PIT LANE', 'BOX'],

  // -- results -------------------------------------------------------------
  'results.title': ['RESULTS', 'RESULTADOS'],
  'results.prize': ['PRIZE', 'PRÊMIO'],
  'results.medalBonus': ['MEDAL BONUS', 'BÔNUS DE MEDALHA'],
  'results.entryFee': ['ENTRY FEE', 'INSCRIÇÃO'],
  'results.net': ['NET', 'SALDO'],
  'results.newRecord': ['NEW TRACK RECORD', 'NOVO RECORDE'],
  'results.bestLap': ['BEST LAP', 'MELHOR VOLTA'],
  'results.totalTime': ['TOTAL TIME', 'TEMPO TOTAL'],
  'results.topSpeed': ['TOP SPEED', 'VEL. MÁXIMA'],
  'results.drift': ['DRIFT', 'DRIFT'],
  'results.contacts': ['CONTACTS', 'CONTATOS'],
  'results.wear': ['WEAR AND DAMAGE', 'DESGASTE E DANOS'],
  'results.retry': ['RETRY', 'DE NOVO'],
  'results.dnf': ['DID NOT FINISH', 'NÃO COMPLETOU'],
  'results.unlocked': ['UNLOCKED', 'DESBLOQUEADO'],
  'results.achievements': ['ACHIEVEMENTS EARNED', 'CONQUISTAS OBTIDAS'],

  // -- notifications -------------------------------------------------------
  'notify.achievement': ['Achievement: {name} (+{reward})', 'Conquista: {name} (+{reward})'],
  'notify.category': ['Category {value} unlocked.', 'Categoria {value} desbloqueada.'],
  'notify.event': ['New event: {name}', 'Novo evento: {name}'],
  'notify.vehicle': ['New car available: {name}', 'Novo carro disponível: {name}'],
  'notify.record': ['New track record at {name}.', 'Novo recorde em {name}.'],
  'notify.garage': ['Garage acquired: {name}', 'Garagem adquirida: {name}'],

  // -- story ---------------------------------------------------------------
  'story.skip': ['HOLD TO SKIP', 'SEGURE PARA PULAR'],
  'story.continue': ['PRESS TO CONTINUE', 'PRESSIONE PARA CONTINUAR'],
  'story.chapter': ['CHAPTER {n}', 'CAPÍTULO {n}'],

  // -- free roam -----------------------------------------------------------
  'roam.title': ['VALE HARBOR', 'VALE HARBOR'],
  'roam.hint': ['Drive to a marker to see what is running there.',
    'Dirija até um marcador para ver o que rola lá.'],
  'roam.enterEvent': ['ENTER EVENT', 'ENTRAR NO EVENTO'],
  'roam.return': ['RETURN', 'VOLTAR'],
  'roam.discovered': ['Found: {name}', 'Encontrado: {name}'],

  // -- extras --------------------------------------------------------------
  'extras.title': ['EXTRAS', 'EXTRAS'],
  'extras.achievements': ['ACHIEVEMENTS', 'CONQUISTAS'],
  'extras.records': ['RECORDS', 'RECORDES'],
  'extras.stats': ['STATISTICS', 'ESTATÍSTICAS'],
  'extras.gallery': ['GALLERY', 'GALERIA'],
  'extras.credits': ['CREDITS', 'CRÉDITOS'],
  'extras.noRecords': ['No records set yet.', 'Nenhum recorde marcado ainda.'],
  'extras.locked': ['???', '???'],
  'extras.needCareer': ['Start a career to fill this in.', 'Comece uma carreira para preencher isto.'],

  // -- statistics labels ---------------------------------------------------
  'stat.racesEntered': ['Races entered', 'Corridas disputadas'],
  'stat.racesWon': ['Races won', 'Corridas vencidas'],
  'stat.podiums': ['Podiums', 'Pódios'],
  'stat.distance': ['Distance driven', 'Distância percorrida'],
  'stat.topSpeed': ['Top speed', 'Velocidade máxima'],
  'stat.drift': ['Total drift', 'Drift total'],
  'stat.contacts': ['Contacts', 'Contatos'],
  'stat.cleanRaces': ['Clean races', 'Corridas limpas'],
  'stat.moneyEarned': ['Earned', 'Ganho'],
  'stat.moneySpent': ['Spent', 'Gasto'],
  'stat.repairs': ['Spent on repairs', 'Gasto em reparos'],
  'stat.fuelUsed': ['Fuel used', 'Combustível usado'],
  'stat.tyresFitted': ['Tyre sets fitted', 'Jogos de pneu'],
  'stat.playTime': ['Time played', 'Tempo de jogo'],
};

const KEYS = Object.keys(T);
let langIndex = 0;
const missing = new Set();

export function setLanguage(id) {
  const i = LANGUAGES.findIndex((l) => l.id === id);
  langIndex = i >= 0 ? i : 0;
}

export function language() { return LANGUAGES[langIndex].id; }

/** Translates a key and substitutes {name} placeholders. */
export function t(key, params) {
  const entry = T[key];
  let s;
  if (!entry) {
    if (!missing.has(key)) { missing.add(key); console.warn(`[i18n] missing key "${key}"`); }
    s = key;
  } else {
    s = entry[langIndex] ?? entry[0];
  }
  if (params) {
    for (const k of Object.keys(params)) s = s.split(`{${k}}`).join(String(params[k]));
  }
  return s;
}

/** Picks between two already-written strings — used for inline prose. */
export function pick(en, pt) { return langIndex === 1 ? pt : en; }

/** Story and data text carries both languages inline as {en, pt}. */
export function say(v) {
  if (!v) return '';
  if (typeof v === 'string') return v;
  return langIndex === 1 ? (v.pt ?? v.en) : v.en;
}

export const TRANSLATION_KEYS = KEYS;
export function missingKeys() { return [...missing]; }
