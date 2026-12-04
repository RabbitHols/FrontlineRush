/** User samples and an original procedural casino score, sharing the pause/mute bus. */
export class CombatAudio {
  readonly ready: Promise<void>;
  private files: ArrayBuffer[] = [];
  private buffers: AudioBuffer[] = [];

  private impactBuffer?: AudioBuffer;
  private powerup?: AudioBuffer;
  private context?: AudioContext;
  private output?: DynamicsCompressorNode;
  private decoding?: Promise<void>;
  private voices = new Set<AudioBufferSourceNode>();
  private gunUntil=0;
  private playerGunUntil=0;
  private tones = new Set<OscillatorNode>();
  private musicNext=0;
  private beat=0;
  musicNotes=0;
  private duckUntil = 0;

  private impactAfter=0;
  private hurtAfter=0;
  shotsPlayed = 0;
  rewardsPlayed = 0;
  victoriesPlayed = 0;
  constructor() {
    this.ready = Promise.all(['rubberduck-shot.wav','kenney-loss.wav','power-upp.mp3'].map(async name => {
      const response=await fetch(`${import.meta.env.BASE_URL}audio/${name}`);
      if(!response.ok)throw new Error('Audio non disponibile');
      return response.arrayBuffer();
    })).then(files=>{this.files=files;});
  }
  attach(context:AudioContext) {
    if(this.decoding)return this.decoding;
    this.context=context;
    this.output=context.createDynamicsCompressor();
    this.output.threshold.value=-12;this.output.knee.value=12;this.output.ratio.value=5;
    this.output.attack.value=.003;this.output.release.value=.12;this.output.connect(context.destination);
    this.decoding=this.ready.then(async()=>{
      const decoded=await Promise.all(this.files.map(file=>context.decodeAudioData(file.slice(0))));
      this.buffers=[decoded[0]];this.impactBuffer=decoded[1];this.powerup=decoded[2];
    });
    return this.decoding;
  }
  private play(buffer:AudioBuffer|undefined, volume:number, rate=1, duration?:number, delay=0) {
    const ctx=this.context;
    if(!ctx||ctx.state!=='running'||!buffer||!this.output||this.voices.size>=16)return false;
    const source=ctx.createBufferSource(),gain=ctx.createGain();
    source.buffer=buffer;source.playbackRate.value=rate;
    const start=ctx.currentTime+delay,seconds=Math.min(duration??buffer.duration,buffer.duration)/rate;
    gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(volume,start+.003);
    gain.gain.setValueAtTime(volume,start+Math.max(.004,seconds-Math.min(.07,seconds*.1)));gain.gain.linearRampToValueAtTime(0,start+seconds);
    source.connect(gain);gain.connect(this.output);
    source.onended=()=>{this.voices.delete(source);source.disconnect();gain.disconnect();};
    this.voices.add(source);source.start(start,0,Math.min(duration??buffer.duration,buffer.duration));
    return true;
  }
  // One representative shot for the whole battle, never one sound per weapon.
  // Short CC0 gunshot with a faded tail; the shared cooldown prevents stacking.
  private gun(volume:number){
    const ctx=this.context;if(!ctx||ctx.currentTime<this.gunUntil)return false;
    if(!this.play(this.buffers[0],volume,1,.18))return false;
    this.gunUntil=ctx.currentTime+.20;
    return true;
  }
  shoot() {
    if(!this.context)return;
    this.playerGunUntil=this.context.currentTime+.30;
    const duck=this.context.currentTime<this.duckUntil ? .32 : 1;
    if(this.gun(.38*duck))this.shotsPlayed++;
  }
  enemyShoot() {
    if(!this.context||this.context.currentTime<this.playerGunUntil)return;
    this.gun(.12);
  }
  reward(multiplier=false) {
    if(!this.play(this.powerup,multiplier ? .85 : .7,1))return;
    this.rewardsPlayed++;
    this.duckUntil=(this.context?.currentTime??0)+.14;
  }
  victory() {
    this.chime([72,76,79,84,88],.09);this.victoriesPlayed++;
    this.duckUntil=(this.context?.currentTime??0)+3;
  }
  impact(strong=false){
    const ctx=this.context;if(!ctx||ctx.currentTime<(strong?this.hurtAfter:this.impactAfter))return;
    if(this.play(this.impactBuffer,strong?.55:.13,1,strong?.22:.08)){
      this.impactAfter=ctx.currentTime+(strong?.24:.12);
      if(strong)this.hurtAfter=ctx.currentTime+.24;
    }
  }
  explosion(){
    const ctx=this.context;if(!ctx||ctx.currentTime<this.impactAfter)return;
    this.impactAfter=ctx.currentTime+.25;
    this.play(this.buffers[0],.48,.55,.3);this.tone(28,.32,.13);
  }
  click() {this.tone(88,.045,.045);}
  warning(){this.chime([60,66],.11);}
  private chime(notes:number[],spacing:number){notes.forEach((note,i)=>this.tone(note,.16,.07,i*spacing));}
  private tone(note:number,duration:number,volume:number,delay=0,type:OscillatorType='sine'){
    const ctx=this.context;if(!ctx||ctx.state!=='running'||!this.output||this.tones.size>=48)return;
    const oscillator=ctx.createOscillator(),gain=ctx.createGain(),start=ctx.currentTime+delay;
    oscillator.type=type;oscillator.frequency.value=440*2**((note-69)/12);
    gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(volume,start+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    oscillator.connect(gain);gain.connect(this.output);this.tones.add(oscillator);
    oscillator.onended=()=>{this.tones.delete(oscillator);oscillator.disconnect();gain.disconnect();};
    oscillator.start(start);oscillator.stop(start+duration+.01);
  }
  /** Frame-driven lookahead: no background timers survive host pause or results. */
  music(active:boolean,intensity:number){
    const ctx=this.context;
    if(!active||!ctx||ctx.state!=='running'){if(this.musicNext)this.stopMusic();return;}
    intensity=Math.max(0,Math.min(1,intensity));
    const step=60/(112+intensity*24)/2;
    if(this.musicNext<ctx.currentTime-.15)this.musicNext=ctx.currentTime;
    while(this.musicNext<ctx.currentTime+.10){
      const delay=Math.max(0,this.musicNext-ctx.currentTime),chord=Math.floor(this.beat/16)%4;
      const roots=[48,53,55,48],root=roots[chord],arp=[0,4,7,12,7,4,9,7];
      const duck=ctx.currentTime<this.duckUntil?.4:1;
      this.tone(root+24+arp[this.beat%8],.13,.027*duck,delay);this.musicNotes++;
      if(this.beat%2===0)this.tone(root-12,.22,.045*duck,delay,'triangle');
      if(this.beat%4===0)for(const interval of [0,4,7])this.tone(root+interval,.30,.012*duck,delay,'triangle');
      if(intensity>.45&&this.beat%2===1)this.tone(root+36+arp[(this.beat+2)%8],.06,.018*duck,delay);
      this.beat++;this.musicNext+=step;
    }
  }
  private stopMusic(){for(const tone of this.tones)tone.stop();this.tones.clear();this.musicNext=0;this.beat=0;}

  stop() {this.stopMusic();for(const voice of this.voices)voice.stop();this.voices.clear();this.duckUntil=0;this.gunUntil=0;this.playerGunUntil=0;this.impactAfter=0;this.hurtAfter=0;}
}
